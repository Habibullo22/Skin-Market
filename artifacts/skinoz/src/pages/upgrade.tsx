import type { SkinRarity, SkinWear } from "@workspace/api-client-react";
import { useState, useMemo, useEffect, useCallback } from "react";
import {
  useGetInventory,
  useListUpgradeTargets,
  useUpgradeItem,
  getGetMeQueryKey,
  getGetInventoryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, useAnimationControls, AnimatePresence } from "framer-motion";
import { useToast } from "../hooks/use-toast";
import { SkinCard } from "../components/SkinCard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { formatCoins } from "../lib/utils";
import { ArrowRight, Search, Zap, TrendingUp } from "lucide-react";
import { playWin, playLose, playUpgradeSpin } from "../lib/sounds";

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
  return Math.min(MAX_CHANCE, Math.max(MIN_CHANCE, (inputPrice * HOUSE_EDGE) / targetPrice));
}

function chanceColor(c: number) {
  if (c >= 0.75) return "#22c55e";
  if (c >= 0.65) return "#eab308";
  return "#f97316";
}

type Particle = { id: number; x: number; y: number; color: string; angle: number; size: number };

export default function Upgrade() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: inventory = [] } = useGetInventory();
  const [selectedInputId, setSelectedInputId] = useState<string | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [resultText, setResultText] = useState<"WON" | "LOST" | null>(null);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [screenFlash, setScreenFlash] = useState<"win" | "lose" | null>(null);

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

  useEffect(() => {
    controls.set({ rotate: 0 });
    setResultText(null);
  }, [selectedInputId, selectedTargetId, controls]);

  const triggerParticles = useCallback((color: string) => {
    const burst: Particle[] = Array.from({ length: 32 }, (_, i) => ({
      id: Date.now() + i,
      x: 50,
      y: 50,
      color,
      angle: (i / 32) * 360,
      size: 4 + Math.random() * 8,
    }));
    setParticles(burst);
    setTimeout(() => setParticles([]), 1400);
  }, []);

  const handleUpgrade = async () => {
    if (!inputItem || !targetSkin || spinning) return;
    setSpinning(true);
    setResultText(null);
    setScreenFlash(null);
    playUpgradeSpin();

    try {
      const data = await upgrade.mutateAsync({
        data: { inventoryItemId: inputItem.id, targetSkinId: targetSkin.id },
      });

      const winArcDeg = chance * 360;
      const SPINS = 7;
      let stopAngle: number;
      if (data.success) {
        const margin = Math.min(winArcDeg * 0.15, 10);
        const pointerInArc = margin + Math.random() * Math.max(1, winArcDeg - 2 * margin);
        stopAngle = (360 - pointerInArc) % 360;
      } else {
        const failArc = 360 - winArcDeg;
        const margin = Math.min(failArc * 0.15, 10);
        const pointerInArc = winArcDeg + margin + Math.random() * Math.max(1, failArc - 2 * margin);
        stopAngle = (360 - pointerInArc) % 360;
      }

      const finalRotate = SPINS * 360 + stopAngle;
      controls.set({ rotate: 0 });
      await controls.start({
        rotate: finalRotate,
        transition: { duration: 5.0, ease: [0.12, 0.8, 0.15, 1] },
      });

      setResultText(data.success ? "WON" : "LOST");
      setScreenFlash(data.success ? "win" : "lose");
      setTimeout(() => setScreenFlash(null), 600);

      if (data.success) {
        playWin();
        triggerParticles("#22c55e");
        toast({ title: "🎉 Upgrade success!", description: `You won ${targetSkin.name}!` });
      } else {
        playLose();
        toast({ title: "Upgrade failed", description: `${inputItem.skin.name} was lost.`, variant: "destructive" });
      }

      queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      setSelectedInputId(null);
      setSelectedTargetId(null);
    } catch (err: any) {
      toast({ title: "Upgrade failed", description: err?.response?.data?.error ?? "Try again.", variant: "destructive" });
    } finally {
      setSpinning(false);
    }
  };

  const ownedItems = (inventory as InvItem[]).filter((i) => !i.listed);
  const wheelColor = chanceColor(chance);

  return (
    <div className="max-w-6xl mx-auto w-full flex flex-col gap-8">
      {/* Screen flash overlay */}
      <AnimatePresence>
        {screenFlash && (
          <motion.div
            key="flash"
            className="fixed inset-0 pointer-events-none z-50"
            style={{ backgroundColor: screenFlash === "win" ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.25)" }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          />
        )}
      </AnimatePresence>

      {/* Particles */}
      {particles.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
          {particles.map((p) => (
            <motion.div
              key={p.id}
              className="absolute rounded-full"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: p.size,
                height: p.size,
                backgroundColor: p.color,
              }}
              initial={{ scale: 1, opacity: 1, x: 0, y: 0 }}
              animate={{
                scale: 0,
                opacity: 0,
                x: Math.cos((p.angle * Math.PI) / 180) * (120 + Math.random() * 120),
                y: Math.sin((p.angle * Math.PI) / 180) * (120 + Math.random() * 120),
              }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            />
          ))}
        </div>
      )}

      <div className="text-center">
        <motion.h1
          className="text-4xl font-black uppercase tracking-wider mb-2 flex items-center justify-center gap-3"
          animate={{ textShadow: spinning ? ["0 0 20px #f59e0b", "0 0 40px #f59e0b", "0 0 20px #f59e0b"] : "0 0 0px transparent" }}
          transition={{ duration: 0.8, repeat: spinning ? Infinity : 0 }}
        >
          <Zap className="w-8 h-8 text-yellow-400" />
          UPGRADE
          <TrendingUp className="w-7 h-7 text-green-400" />
        </motion.h1>
        <p className="text-muted-foreground">Risk a skin for a chance to win something more valuable • Min {(MIN_CHANCE * 100).toFixed(0)}% success rate</p>
      </div>

      {/* Main upgrade arena */}
      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-center bg-card border border-border rounded-2xl p-6">
        {/* Input skin */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Your Skin (Input)</div>
          <AnimatePresence mode="wait">
            {inputItem ? (
              <motion.div key={inputItem.id} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                <SkinCard skin={inputItem.skin} className="w-48" />
              </motion.div>
            ) : (
              <motion.div key="empty-input" className="w-48 h-56 border-2 border-dashed border-border rounded-lg flex items-center justify-center text-muted-foreground text-sm text-center px-4">
                Pick an item from your inventory below
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Wheel */}
        <div className="flex flex-col items-center gap-4 my-4">
          <div className="relative w-64 h-64">
            {/* Outer glow ring */}
            <motion.div
              className="absolute -inset-2 rounded-full"
              style={{ background: `radial-gradient(circle, ${wheelColor}33 0%, transparent 70%)` }}
              animate={spinning ? { opacity: [0.5, 1, 0.5] } : { opacity: 0.5 }}
              transition={{ duration: 0.6, repeat: spinning ? Infinity : 0 }}
            />

            {/* Pointer */}
            <div className="absolute top-[-16px] left-1/2 -translate-x-1/2 z-30">
              <div
                className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[24px] drop-shadow-[0_0_12px_rgba(235,75,75,0.9)]"
                style={{ borderTopColor: "#eb4b4b" }}
              />
            </div>

            {/* Spinning wheel */}
            <motion.div
              animate={controls}
              className="w-full h-full rounded-full border-4 border-border/50"
              style={{
                background: targetSkin
                  ? `conic-gradient(${wheelColor} 0deg ${chance * 360}deg, #1f1f1f ${chance * 360}deg 360deg)`
                  : "conic-gradient(#2a2a2a 0deg 360deg)",
                boxShadow: spinning ? `0 0 40px ${wheelColor}66, 0 0 80px ${wheelColor}33` : `0 0 20px ${wheelColor}33`,
              }}
            />

            {/* Center hub */}
            <div
              className="absolute inset-[30px] rounded-full border-2 border-border flex flex-col items-center justify-center text-center transition-all"
              style={{ background: "hsl(var(--card))" }}
            >
              <AnimatePresence mode="wait">
                {resultText ? (
                  <motion.div
                    key="result"
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 300 }}
                    className={`text-2xl font-black ${resultText === "WON" ? "text-green-400" : "text-red-500"}`}
                  >
                    {resultText === "WON" ? "🏆" : "💀"}
                    <div className="text-lg mt-1">{resultText}</div>
                  </motion.div>
                ) : (
                  <motion.div key="chance">
                    <div className="text-3xl font-black" style={{ color: wheelColor }}>
                      {targetSkin ? `${(chance * 100).toFixed(1)}%` : "—"}
                    </div>
                    {multiplier > 0 && (
                      <div className="text-xs text-muted-foreground mt-1 font-bold">{multiplier.toFixed(2)}x</div>
                    )}
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mt-0.5">chance</div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Chance bar */}
          {targetSkin && (
            <div className="w-64">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">Win chance</span>
                <span className="font-bold" style={{ color: wheelColor }}>{(chance * 100).toFixed(1)}%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: wheelColor }}
                  initial={{ width: 0 }}
                  animate={{ width: `${chance * 100}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
            </div>
          )}

          <Button
            size="lg"
            onClick={handleUpgrade}
            disabled={!inputItem || !targetSkin || spinning}
            className="bg-primary hover:bg-primary/90 text-white font-black text-base px-10 h-14 border-none"
            style={{ boxShadow: spinning ? "0 0 30px rgba(235,75,75,0.8)" : "0 0 20px rgba(235,75,75,0.4)" }}
          >
            <motion.div animate={spinning ? { rotate: 360 } : {}} transition={{ duration: 0.5, repeat: spinning ? Infinity : 0 }}>
              <Zap className="w-5 h-5 mr-2" />
            </motion.div>
            {spinning ? "SPINNING..." : "UPGRADE"}
          </Button>
        </div>

        {/* Target skin */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold">Target Skin (Prize)</div>
          <AnimatePresence mode="wait">
            {targetSkin ? (
              <motion.div key={targetSkin.id} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}>
                <SkinCard skin={targetSkin} className="w-48" />
              </motion.div>
            ) : (
              <motion.div key="empty-target" className="w-48 h-56 border-2 border-dashed border-border rounded-lg flex items-center justify-center text-muted-foreground text-sm text-center px-4">
                Pick a target from the list below
              </motion.div>
            )}
          </AnimatePresence>
          {targetSkin && inputItem && (
            <div className="text-center">
              <div className="text-xs text-muted-foreground">Profit if win</div>
              <div className="font-black text-green-400 text-lg">
                +{formatCoins(targetSkin.price - inputPrice)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Your Inventory */}
      <div>
        <h2 className="text-xl font-bold uppercase mb-3 flex items-center gap-2">
          <ArrowRight className="w-5 h-5 text-primary" /> Your Inventory
        </h2>
        {ownedItems.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
            No skins available. Open a case first!
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
            {ownedItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelectedInputId(item.id === selectedInputId ? null : item.id)}
                className={`relative rounded-lg transition-all ${
                  item.id === selectedInputId
                    ? "ring-2 ring-primary scale-105 shadow-[0_0_20px_rgba(235,75,75,0.6)]"
                    : "hover:ring-1 hover:ring-primary/40 hover:scale-[1.02]"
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
          <div className="flex items-center justify-between mb-3 flex-wrap gap-3">
            <h2 className="text-xl font-bold uppercase flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-400" /> Possible Targets
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search target..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
          </div>
          {(targets as Skin[]).length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
              No targets in range for this skin. Try a more valuable input skin.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {(targets as Skin[]).map((skin) => {
                const c = chanceFor(inputPrice, skin.price);
                const col = chanceColor(c);
                return (
                  <button
                    key={skin.id}
                    onClick={() => setSelectedTargetId(skin.id === selectedTargetId ? null : skin.id)}
                    className={`relative rounded-lg transition-all ${
                      skin.id === selectedTargetId
                        ? "ring-2 ring-yellow-400 scale-105 shadow-[0_0_20px_rgba(250,204,21,0.6)]"
                        : "hover:ring-1 hover:ring-yellow-400/40 hover:scale-[1.02]"
                    }`}
                  >
                    <SkinCard skin={skin} />
                    <div
                      className="absolute top-1 right-1 bg-background/90 backdrop-blur px-1.5 py-0.5 rounded text-[10px] font-black border"
                      style={{ color: col, borderColor: `${col}44` }}
                    >
                      {(c * 100).toFixed(0)}%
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
