import { useGetRecentDrops } from "@workspace/api-client-react";
import { getRarityColor, formatCoins } from "../lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { Coins } from "lucide-react";

export function LiveDrops() {
  const { data: drops } = useGetRecentDrops({ query: { refetchInterval: 5000 } });

  if (!drops || drops.length === 0) return null;

  return (
    <div className="w-full bg-card/50 border-y border-border overflow-hidden relative h-20 flex items-center">
      <div className="absolute left-0 top-0 bottom-0 w-24 bg-gradient-to-r from-background to-transparent z-10 flex items-center pl-4 font-bold text-sm text-muted-foreground tracking-widest uppercase">
        LIVE
      </div>
      <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-background to-transparent z-10" />

      <div className="flex gap-2 px-24 overflow-x-hidden w-full items-center">
        <AnimatePresence>
          {drops.slice(0, 15).map((drop) => {
            const color = getRarityColor(drop.skin.rarity);
            return (
              <motion.div
                key={drop.id}
                initial={{ opacity: 0, x: -50, width: 0 }}
                animate={{ opacity: 1, x: 0, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.4, type: "spring" }}
                className="flex-shrink-0 flex items-center gap-3 bg-background border rounded p-1.5 pr-4 border-l-2 shadow-sm whitespace-nowrap"
                style={{ borderLeftColor: color }}
              >
                <div className="relative w-12 h-10 flex items-center justify-center bg-card rounded overflow-hidden">
                  <div className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(circle, ${color}, transparent)` }} />
                  <img src={drop.skin.image} alt={drop.skin.name} className="w-10 h-8 object-contain relative z-10" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] text-muted-foreground uppercase">{drop.username}</span>
                  <span className="text-xs font-bold truncate max-w-[120px]" style={{ color }}>{drop.skin.name}</span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
