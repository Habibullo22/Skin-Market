import { useState, useRef, useEffect } from "react";
import { useParams } from "wouter";
import {
  useGetCase,
  useOpenCase,
  useGetMe,
  getGetMeQueryKey,
  useQuickSellItem,
  getGetInventoryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCoins } from "../lib/utils";
import { Button } from "../components/ui/button";
import { SkinCard } from "../components/SkinCard";
import { Coins, Unlock } from "lucide-react";
import { motion, useAnimationControls } from "framer-motion";
import { useToast } from "../hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";

const CARD_WIDTH = 184;
const GAP = 16;
const STRIDE = CARD_WIDTH + GAP; // 200px
const ANIMATION_MS = 5500;

export default function CaseDetail() {
  const { caseId } = useParams();
  const { data: caseItem } = useGetCase(caseId || "", { query: { enabled: !!caseId } });
  const { data: user } = useGetMe();
  const openCase = useOpenCase();
  const quickSell = useQuickSellItem();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const controls = useAnimationControls();

  const [isOpening, setIsOpening] = useState(false);
  const [rollSequence, setRollSequence] = useState<any[]>([]);
  const [resultSkin, setResultSkin] = useState<any>(null);
  const [wonInventoryItemId, setWonInventoryItemId] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const wheelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    controls.set({ x: 0 });
  }, [controls]);

  const handleOpen = () => {
    if (!caseItem || !user) return;
    if (user.balance < caseItem.price) {
      toast({
        title: "Insufficient Balance",
        description: "You need more coins to open this case.",
        variant: "destructive",
      });
      return;
    }

    setIsOpening(true);
    setRollSequence([]);
    setShowResult(false);
    setResultSkin(null);
    setWonInventoryItemId(null);
    controls.set({ x: 0 });

    openCase.mutate(
      { caseId: caseItem.id },
      {
        onSuccess: async (data: any) => {
          setRollSequence(data.rollSequence);
          setResultSkin(data.skin);
          setWonInventoryItemId(data.inventoryItemId ?? null);
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });

          // Wait one tick for the strip to render
          await new Promise((r) => setTimeout(r, 50));

          const winnerIndex: number = data.winnerIndex ?? data.rollSequence.length - 1;
          // Container is positioned at left: 50% (i.e. its left edge sits at viewport center).
          // To center card N's middle on the marker, translate by -(N * STRIDE + CARD_WIDTH/2).
          // Add a small jitter (within ±35% of card width) so it looks organic but still on the winner card.
          const center = winnerIndex * STRIDE + CARD_WIDTH / 2;
          const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.7);
          const targetX = -(center + jitter);

          await controls.start({
            x: targetX,
            transition: { duration: ANIMATION_MS / 1000, ease: [0.15, 0.7, 0.1, 1] },
          });

          setShowResult(true);
          setIsOpening(false);
        },
        onError: () => {
          setIsOpening(false);
          toast({
            title: "Error",
            description: "Failed to open case.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleSell = () => {
    if (!wonInventoryItemId) {
      setShowResult(false);
      return;
    }
    quickSell.mutate(
      { itemId: wonInventoryItemId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
          toast({
            title: "Skin sold!",
            description: `You received ${formatCoins((resultSkin?.price ?? 0) * 0.85)}.`,
          });
          setShowResult(false);
        },
        onError: () => {
          toast({
            title: "Failed to sell",
            description: "Try again from your inventory.",
            variant: "destructive",
          });
        },
      },
    );
  };

  if (!caseItem) return <div>Loading...</div>;

  return (
    <div className="flex flex-col items-center max-w-5xl mx-auto w-full gap-8">
      {/* Case Header */}
      <div className="flex flex-col items-center text-center gap-4">
        <img src={caseItem.image} alt={caseItem.name} className="w-64 h-64 object-contain drop-shadow-2xl" />
        <h1 className="text-4xl font-black uppercase tracking-wider">{caseItem.name}</h1>
        <div className="flex gap-2">
          <Button
            size="lg"
            className="text-lg h-16 px-8 font-bold bg-primary hover:bg-primary/90 transition-all text-white border-none shadow-[0_0_20px_rgba(235,75,75,0.4)]"
            onClick={handleOpen}
            disabled={isOpening}
          >
            <Unlock className="w-6 h-6 mr-2" />
            OPEN FOR {formatCoins(caseItem.price)}{" "}
            <Coins className="w-5 h-5 ml-2 text-yellow-400" />
          </Button>
        </div>
      </div>

      {/* Animation Area */}
      {isOpening && rollSequence.length > 0 && (
        <div className="w-full h-64 bg-card border-y border-border relative overflow-hidden flex items-center">
          <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-primary z-20 shadow-[0_0_10px_rgba(235,75,75,1)]" />
          <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-card to-transparent z-10" />
          <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-card to-transparent z-10" />

          <motion.div
            ref={wheelRef}
            className="flex gap-4 items-center absolute left-1/2"
            initial={{ x: 0 }}
            animate={controls}
          >
            {rollSequence.map((skin, i) => (
              <div key={i} className="w-[184px] flex-shrink-0">
                <SkinCard skin={skin} />
              </div>
            ))}
          </motion.div>
        </div>
      )}

      {/* Result Modal */}
      <Dialog open={showResult} onOpenChange={setShowResult}>
        <DialogContent className="sm:max-w-md bg-card border-border text-center flex flex-col items-center">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-center uppercase tracking-wider">
              YOU WON!
            </DialogTitle>
          </DialogHeader>
          {resultSkin && (
            <div className="flex flex-col items-center gap-4 py-4 w-full">
              <SkinCard skin={resultSkin} className="w-64 transform scale-110" />
              <div className="flex gap-4 mt-4 w-full">
                <Button variant="outline" className="flex-1" onClick={() => setShowResult(false)}>
                  Keep
                </Button>
                <Button
                  className="flex-1 bg-green-500 hover:bg-green-600 text-white"
                  onClick={handleSell}
                  disabled={quickSell.isPending}
                >
                  Sell for {formatCoins(resultSkin.price * 0.85)}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Case Contents */}
      <div className="w-full mt-12">
        <h2 className="text-2xl font-bold mb-6 text-center">Case Contents</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {caseItem.items.map((item, i) => (
            <div key={i} className="relative">
              <SkinCard skin={item.skin} />
              <div className="absolute top-2 right-2 bg-background/80 backdrop-blur px-2 py-1 rounded text-xs font-bold border border-border">
                {(item.odds * 100).toFixed(2)}%
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
