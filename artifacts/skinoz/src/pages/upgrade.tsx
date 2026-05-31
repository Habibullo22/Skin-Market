import type { SkinRarity, SkinWear } from "@workspace/api-client-react";
import { useState, useMemo, useEffect } from "react";
import {
  useGetInventory,
  useListUpgradeTargets,
  useUpgradeItem,
  getGetMeQueryKey,
  getGetInventoryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, useAnimationControls } from "framer-motion";
import { useToast } from "../hooks/use-toast";
import { SkinCard } from "../components/SkinCard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { formatCoins, getRarityColor } from "../lib/utils";
import { ArrowRight, Search, Zap } from "lucide-react";

type Skin = {
  id: string;
  name: string;
  weapon: string;
  rarity: SkinRarity;
  wear: SkinWear;
  image: string;
  price: number;
  collection: string;
  statTrak?: boolean;
};

type InvItem = {
  id: string;
  acquiredAt: string;
  source: string;
  listed?: boolean;
  skin: Skin;
};

const HOUSE_EDGE = 0.85;
const MIN_CHANCE = 0.60;
const MAX_CHANCE = 0.85;

function chanceFor(inputPrice: number, targetPrice: number) {
  if (targetPrice <= 0) return 0;
  return Math.min(MAX_CHANCE, (inputPrice * HOUSE_EDGE) / targetPrice);
}

export default function Upgrade() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: inventory = [] } = useGetInventory();
  const [selectedInputId, setSelectedInputId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);

  const inputItem = useMemo(
    () => (inventory as InvItem[]).find((i) => i.id === selectedInputId && !i.listed) || null,
    [inventory, selectedInputId],
  );

  const inputPrice = inputItem?.skin.price ?? 0;
  const { data: targets = [] } = useListUpgradeTargets(
    { inputPrice, q: search || undefined },
    { query: { enabled: !!inputItem } },
  );
  const targetSkin = useMemo(
    () => (targets as Skin[]).find((s) => s.id === selectedTargetId) || null,
    [targets, selectedTargetId],
  );

  const chance = inputItem && targetSkin ? chanceFor(inputPrice, targetSkin.price) : 0;
  const multiplier = targetSkin && inputPrice > 0 ? targetSkin.price / inputPrice : 0;

  const upgrade = useUpgradeItem();
  const controls = useAnimationControls();

  // The pointer target angle is 0deg (top). Success arc spans from 0 → chance*360.
  // Reset rotation when inputs change
  useEffect(() => {
    controls.set({ rotate: 0 });
    setResultText(null);
  }, [selectedInputId, selectedTargetId, controls]);

  const handleUpgrade = async () => {
    if (!inputItem || !targetSkin || spinning) return;
    setSpinning(true);
    setResultText(null);
    try {
      const data = await upgrade.mutateAsync({
        data: { inventoryItemId: inputItem.id, targetSkinId: targetSkin.id },
      });
      // Compute target angle so the pointer (top, 0deg) lands inside the win arc on success or outside on fail.
      const winArcDeg = chance * 360; // 0 .. winArcDeg is the green segment
      const SPINS = 6;
      // pointer hits top of wheel; arc rotates by `rotate`. Pointer position relative to wheel = -rotate mod 360.
      let stopAngle: number; // final value of rotate (mod 360)
      if (data.success) {
        // pointer must be inside [0, winArcDeg]; choose a position within (5deg margin from edges)
        const margin = Math.min(winArcDeg * 0.15, 8);
        const pointerInArc = margin + Math.random() * Math.max(1, winArcDeg - 2 * margin);
        // rotate s.t. (-rotate mod 360) = pointerInArc  => rotate = (360 - pointerInArc) mod 360
        stopAngle = (360 - pointerInArc) % 360;
      } else {
        const failArc = 360 - winArcDeg;
        const margin = Math.min(failArc * 0.15, 8);
        const pointerInArc = winArcDeg + margin + Math.random() * Math.max(1, failArc - 2 * margin);
        stopAngle = (360 - pointerInArc) % 360;
      }
      const finalRotate = SPINS * 360 + stopAngle;
      controls.set({ rotate: 0 });
      await controls.start({
        rotate: finalRotate,
        transition: { duration: 4.5, ease: [0.15, 0.7, 0.2, 1] },
      });
      setResultText(data.success ? "WON" : "LOST");
      if (data.success) {
        toast({
          title: "🎉 Upgrade success!",
          description: `You won ${targetSkin.name}!`,
        });
      } else {
        toast({
          title: "Upgrade failed",
          description: `${inputItem.skin.name} was lost.`,
          variant: "destructive",
        });
      }
      queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setSelectedInputId(null);
      setSelectedTargetId(null);
    } catch (err: any) {
      toast({
        title: "Upgrade failed",
        description: err?.response?.data?.error ?? "Try again.",
        variant: "destructive",
      });
    } finally {
      setSpinning(false);
    }
  };

  const ownedItems = (inventory as InvItem[]).filter((i) => !i.listed);

  return (
    <div className="max-w-6xl mx-auto w-full flex flex-col gap-8">
      <div className="text-center">
        <h1 className="text-4xl font-black uppercase tracking-wider mb-2">
          <Zap className="inline w-8 h-8 text-yellow-400 mr-2" />
          UPGRADE
        </h1>
        <p className="text-muted-foreground">
          Risk a skin for a chance to win a more valuable one
        </p>
      </div>

      {/* Wheel + Selection Zone */}
      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-center bg-card border border-border rounded-lg p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Your skin</div>
          {inputItem ? (
            <SkinCard skin={inputItem.skin} className="w-48" />
          ) : (
            <div className="w-48 h-56 border-2 border-dashed border-border rounded-md flex items-center justify-center text-muted-foreground text-sm text-center px-4">
              Pick an item from your inventory below
            </div>
          )}
        </div>

        {/* Wheel */}
        <div className="flex flex-col items-center gap-3 my-6">
          <div className="relative w-64 h-64">
            {/* Pointer */}
            <div className="absolute top-[-12px] left-1/2 -translate-x-1/2 z-30">
              <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-primary drop-shadow-[0_0_10px_rgba(235,75,75,0.8)]" />
            </div>
            <motion.div
              animate={controls}
              className="w-full h-full rounded-full border-4 border-border shadow-[0_0_30px_rgba(235,75,75,0.3)]"
              style={{
                background: targetSkin
                  ? `conic-gradient(#22c55e 0deg ${chance * 360}deg, #1f1f1f ${chance * 360}deg 360deg)`
                  : "#1f1f1f",
              }}
            />
            <div className="absolute inset-8 rounded-full bg-card border-2 border-border flex flex-col items-center justify-center text-center">
              {resultText ? (
                <>
                  <div
                    className={`text-3xl font-black ${
                      resultText === "WON" ? "text-green-500" : "text-red-500"
                    }`}
                  >
                    {resultText}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-4xl font-black text-yellow-400">
                    {targetSkin ? `${(chance * 100).toFixed(1)}%` : "—"}
                  </div>
                  <div className="text-xs uppercase text-muted-foreground mt-1">chance</div>
                  {multiplier > 0 && (
                    <div className="text-xs text-muted-foreground mt-1">
                      {multiplier.toFixed(2)}x
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          <Button
            size="lg"
            onClick={handleUpgrade}
            disabled={!inputItem || !targetSkin || spinning}
            className="bg-primary hover:bg-primary/90 text-white font-bold text-base px-8 h-12 border-none shadow-[0_0_20px_rgba(235,75,75,0.4)]"
          >
            <Zap className="w-5 h-5 mr-2" />
            UPGRADE
          </Button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Target skin</div>
          {targetSkin ? (
            <SkinCard skin={targetSkin} className="w-48" />
          ) : (
            <div className="w-48 h-56 border-2 border-dashed border-border rounded-md flex items-center justify-center text-muted-foreground text-sm text-center px-4">
              Pick a target from the list
            </div>
          )}
        </div>
      </div>

      {/* Your Inventory */}
      <div>
        <h2 className="text-xl font-bold uppercase mb-3">Your Inventory</h2>
        {ownedItems.length === 0 ? (
          <div className="bg-card border border-border rounded p-8 text-center text-muted-foreground">
            No skins available. Open a case first!
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
            {ownedItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedInputId(item.id === selectedInputId ? null : item.id)}
                className={`relative rounded transition-all ${
                  item.id === selectedInputId
                    ? "ring-2 ring-primary scale-105 shadow-[0_0_15px_rgba(235,75,75,0.5)]"
                    : "hover:ring-1 hover:ring-border"
                }`}
              >
                <SkinCard skin={item.skin} />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Targets */}
      {inputItem && (
        <div>
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h2 className="text-xl font-bold uppercase">Possible targets</h2>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search target..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          {(targets as Skin[]).length === 0 ? (
            <div className="bg-card border border-border rounded p-8 text-center text-muted-foreground">
              No targets in range for this skin.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {(targets as Skin[]).map((skin) => {
                const c = chanceFor(inputPrice, skin.price);
                return (
                  <button
                    key={skin.id}
                    onClick={() => setSelectedTargetId(skin.id === selectedTargetId ? null : skin.id)}
                    className={`relative rounded transition-all ${
                      skin.id === selectedTargetId
                        ? "ring-2 ring-yellow-400 scale-105 shadow-[0_0_15px_rgba(250,204,21,0.5)]"
                        : "hover:ring-1 hover:ring-border"
                    }`}
                  >
                    <SkinCard skin={skin} />
                    <div className="absolute top-1 right-1 bg-background/90 backdrop-blur px-1.5 py-0.5 rounded text-[10px] font-bold border border-border">
                      {(c * 100).toFixed(1)}%
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
