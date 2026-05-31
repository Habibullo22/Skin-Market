import { useState, useRef, useEffect, useCallback } from "react";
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
import { Coins, Unlock, Star } from "lucide-react";
import { motion, useAnimationControls, AnimatePresence } from "framer-motion";
import { useToast } from "../hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { scheduleRollTicks, playWin, playLose } from "../lib/sounds";

const CARD_WIDTH = 184;
const GAP = 16;
const STRIDE = CARD_WIDTH + GAP;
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
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; color: string; angle: number }[]>([]);

  useEffect(() => {
    controls.set({ x: 0 });
  }, [controls]);

  const triggerParticles = useCallback((color: string) => {
    const burst = Array.from({ length: 24 }, (_, i) => ({
      id: Date.now() + i,
      x: 50 + (Math.random() - 0.5) * 20,
      y: 50 + (Math.random() - 0.5) * 20,
      color,
      angle: (i / 24) * 360,
    }));
    setParticles(burst);
    setTimeout(() => setParticles([]), 1200);
  }, []);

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

          await new Promise((r) => setTimeout(r, 50));

          const winnerIndex: number = data.winnerIndex ?? data.rollSequence.length - 1;
          const center = winnerIndex * STRIDE + CARD_WIDTH / 2;
          const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.7);
          const targetX = -(center + jitter);

          scheduleRollTicks(ANIMATION_MS, data.rollSequence.length);

          await controls.start({
            x: targetX,
            transition: { duration: ANIMATION_MS / 1000, ease: [0.15, 0.7, 0.1, 1] },
          });

          const rarityColor = getRarityParticleColor(data.skin?.rarity ?? "consumer_grade");
          triggerParticles(rarityColor);
          
          if (data.skin?.rarity === "covert" || data.skin?.rarity === "classified") {
            playWin();
          } else {
            playWin();
          }

          await new Promise((r) => setTimeout(r, 400));
          setShowResult(true);
          setIsOpening(false);
        },
        onError: () => {
          setIsOpening(false);
          toast({ title: "Error", description: "Failed to open case.", variant: "destructive" });
        },
      },
    );
  };

  const handleSell = () => {
    if (!wonInventoryItemId) { setShowResult(false); return; }
    quickSell.mutate(
      { itemId: wonInventoryItemId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
          toast({ title: "Skin sold!", description: `You received ${formatCoins((resultSkin?.price ?? 0) * 0.85)}.` });
          setShowResult(false);
        },
        onError: () => toast({ title: "Failed to sell", description: "Try again from your inventory.", variant: "destructive" }),
      },
    );
  };

  if (!caseItem) return <div className="flex items-center justify-center py-24 text-muted-foreground">Loading...</div>;

  return (
    <div className="flex flex-col items-center max-w-5xl mx-auto w-full gap-8">
      {/* Case Header */}
      <motion.div
        className="flex flex-col items-center text-center gap-4"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <motion.img
          src={caseItem.image}
          alt={caseItem.name}
          className="w-56 h-56 object-contain drop-shadow-2xl"
          animate={isOpening ? { scale: [1, 1.05, 1], filter: ["brightness(1)", "brightness(1.4)", "brightness(1)"] } : {}}
          transition={{ duration: 0.8, repeat: isOpening ? Infinity : 0 }}
        />
        <h1 className="text-4xl font-black uppercase tracking-wider">{caseItem.name}</h1>
        <Button
          size="lg"
          className="text-lg h-16 px-10 font-bold bg-primary hover:bg-primary/90 transition-all text-white border-none shadow-[0_0_30px_rgba(235,75,75,0.5)] hover:shadow-[0_0_50px_rgba(235,75,75,0.8)] disabled:opacity-60"
          onClick={handleOpen}
          disabled={isOpening}
        >
          {isOpening ? (
            <>
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }} className="mr-2">
                <Unlock className="w-6 h-6" />
              </motion.div>
              OPENING...
            </>
          ) : (
            <>
              <Unlock className="w-6 h-6 mr-2" />
              OPEN FOR {formatCoins(caseItem.price)} <Coins className="w-5 h-5 ml-2 text-yellow-400" />
            </>
          )}
        </Button>
      </motion.div>

      {/* Animation Area */}
      <AnimatePresence>
        {isOpening && rollSequence.length > 0 && (
          <motion.div
            key="reel"
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: 0 }}
            className="w-full bg-card border-y border-border relative overflow-hidden"
            style={{ height: 260 }}
          >
            {/* Glow line */}
            <div className="absolute left-1/2 top-0 bottom-0 w-1 bg-primary z-20 shadow-[0_0_20px_rgba(235,75,75,1),0_0_40px_rgba(235,75,75,0.6)]" />
            {/* Triangle markers */}
            <div className="absolute left-1/2 -translate-x-1/2 top-0 z-30 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-primary" />
            <div className="absolute left-1/2 -translate-x-1/2 bottom-0 z-30 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-b-[20px] border-b-primary" />
            {/* Fade edges */}
            <div className="absolute inset-y-0 left-0 w-36 bg-gradient-to-r from-card to-transparent z-10 pointer-events-none" />
            <div className="absolute inset-y-0 right-0 w-36 bg-gradient-to-l from-card to-transparent z-10 pointer-events-none" />

            <motion.div
              className="flex gap-4 items-center absolute left-1/2"
              style={{ top: "50%", transform: "translateY(-50%)" }}
              initial={{ x: 0 }}
              animate={controls}
            >
              {rollSequence.map((skin, i) => (
                <div key={i} className="w-[184px] flex-shrink-0">
                  <SkinCard skin={skin} />
                </div>
              ))}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Particle burst */}
      {particles.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {particles.map((p) => (
            <motion.div
              key={p.id}
              className="absolute w-3 h-3 rounded-full"
              style={{ left: `${p.x}%`, top: `${p.y}%`, backgroundColor: p.color }}
              initial={{ scale: 1, opacity: 1, x: 0, y: 0 }}
              animate={{
                scale: 0,
                opacity: 0,
                x: Math.cos((p.angle * Math.PI) / 180) * 200,
                y: Math.sin((p.angle * Math.PI) / 180) * 200,
              }}
              transition={{ duration: 1.0, ease: "easeOut" }}
            />
          ))}
        </div>
      )}

      {/* Result Modal */}
      <Dialog open={showResult} onOpenChange={setShowResult}>
        <DialogContent className="sm:max-w-md bg-card border-border text-center flex flex-col items-center">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-center uppercase tracking-wider">
              <motion.span
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300 }}
              >
                🎉 YOU WON!
              </motion.span>
            </DialogTitle>
          </DialogHeader>
          {resultSkin && (
            <div className="flex flex-col items-center gap-4 py-4 w-full">
              <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 250, delay: 0.1 }}>
                <SkinCard skin={resultSkin} className="w-64" />
              </motion.div>
              <div className="flex gap-4 mt-4 w-full">
                <Button variant="outline" className="flex-1" onClick={() => setShowResult(false)}>
                  Keep
                </Button>
                <Button className="flex-1 bg-green-500 hover:bg-green-600 text-white" onClick={handleSell} disabled={quickSell.isPending}>
                  Sell for {formatCoins(resultSkin.price * 0.85)}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Case Contents */}
      <div className="w-full mt-4">
        <h2 className="text-2xl font-bold mb-6 text-center flex items-center justify-center gap-2">
          <Star className="w-6 h-6 text-yellow-400" /> Case Contents
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {caseItem.items.map((item, i) => (
            <div key={i} className="relative group">
              <SkinCard skin={item.skin} />
              <div className="absolute top-2 right-2 bg-background/90 backdrop-blur px-2 py-1 rounded text-xs font-bold border border-border">
                {(item.odds * 100).toFixed(2)}%
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function getRarityParticleColor(rarity: string): string {
  const map: Record<string, string> = {
    covert: "#eb4b4b",
    classified: "#d32ce6",
    restricted: "#8847ff",
    mil_spec: "#4b69ff",
    industrial_grade: "#5e98d9",
    consumer_grade: "#b0c3d9",
    contraband: "#e4ae39",
  };
  return map[rarity] ?? "#ffffff";
}
