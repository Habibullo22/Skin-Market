import { useGetMe, useListBattles, useJoinBattle, getListBattlesQueryKey } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../components/ui/button";
import { Coins, Users, Sword, Plus, Clock } from "lucide-react";
import { formatCoins } from "../lib/utils";
import { motion } from "framer-motion";
import { useToast } from "../hooks/use-toast";

export default function Battles() {
  const { data: me } = useGetMe();
  const { data: battles = [] } = useListBattles({ status: "waiting" }, { query: { refetchInterval: 4000 } });
  const { data: recentBattles = [] } = useListBattles({ status: "completed" }, { query: { refetchInterval: 10000 } });
  const joinBattle = useJoinBattle();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const handleJoin = (battleId: string) => {
    joinBattle.mutate(
      { battleId, data: { fillBots: false } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListBattlesQueryKey() });
          setLocation(`/battles/${battleId}`);
        },
        onError: (err: any) => {
          const msg = err?.response?.data?.error ?? "Could not join battle";
          toast({ title: msg, variant: "destructive" });
          setLocation(`/battles/${battleId}`);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-6xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-black uppercase tracking-wider flex items-center gap-3">
          <Sword className="w-8 h-8 text-primary" /> Case Battles
        </h1>
        <Link href="/battles/new">
          <Button size="lg" className="font-bold shadow-[0_0_15px_rgba(235,75,75,0.4)] border-none gap-2">
            <Plus className="w-5 h-5" /> CREATE BATTLE
          </Button>
        </Link>
      </div>

      {/* Live battles */}
      <div>
        <h2 className="text-sm uppercase tracking-widest text-muted-foreground font-bold mb-3 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" /> Live Battles
        </h2>
        <div className="flex flex-col gap-3">
          {(battles as any[]).length === 0 ? (
            <div className="text-center py-16 bg-card border border-border rounded-2xl">
              <Sword className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-40" />
              <h2 className="text-xl font-bold mb-2">No Active Battles</h2>
              <p className="text-muted-foreground mb-6 text-sm">Create one and bots will fill empty slots automatically.</p>
              <Link href="/battles/new">
                <Button size="lg">Create Battle</Button>
              </Link>
            </div>
          ) : (
            (battles as any[]).map((battle, idx) => {
              const filledSlots = battle.players.filter((p: any) => p.user || p.isBot).length;
              const open = filledSlots < battle.playerCount;
              const alreadyIn = battle.players.some((p: any) => p.user?.id === me?.id);

              return (
                <motion.div
                  key={battle.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 hover:border-primary/40 transition-colors"
                >
                  {/* Case images */}
                  <div className="flex -space-x-3 shrink-0">
                    {battle.cases.slice(0, 5).map((c: any, i: number) => (
                      <img
                        key={i}
                        src={c.image}
                        alt={c.name}
                        className="w-14 h-14 object-contain drop-shadow-md hover:scale-110 transition-transform"
                        style={{ zIndex: 10 - i }}
                      />
                    ))}
                    {battle.cases.length > 5 && (
                      <div className="w-14 h-14 rounded bg-secondary flex items-center justify-center font-bold text-sm border border-border" style={{ zIndex: 1 }}>
                        +{battle.cases.length - 5}
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="uppercase font-bold text-xs tracking-widest bg-secondary px-2 py-0.5 rounded text-muted-foreground">{battle.mode}</span>
                      <span className="text-yellow-400 font-black flex items-center gap-1">
                        <Coins className="w-4 h-4" /> {formatCoins(battle.totalCost)}
                      </span>
                    </div>
                    <div className="text-sm text-muted-foreground flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {filledSlots} / {battle.playerCount} Players
                    </div>
                    {/* Player avatars */}
                    <div className="flex gap-1.5 mt-1">
                      {Array.from({ length: battle.playerCount }).map((_, i) => {
                        const player = battle.players.find((p: any) => p.slot === i);
                        return (
                          <div
                            key={i}
                            className={`w-8 h-8 rounded border-2 overflow-hidden flex items-center justify-center ${
                              player ? "border-primary" : "border-dashed border-muted-foreground/40"
                            }`}
                          >
                            {player?.user ? (
                              <img src={player.user.avatar} alt="" className="w-full h-full object-cover" />
                            ) : player?.isBot ? (
                              <span className="text-[10px] font-black text-muted-foreground">BOT</span>
                            ) : (
                              <span className="text-muted-foreground/40 text-xs">?</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 shrink-0">
                    {open && !alreadyIn && (
                      <Button
                        className="font-bold bg-green-600 hover:bg-green-700 text-white shadow-[0_0_15px_rgba(34,197,94,0.4)]"
                        onClick={() => handleJoin(battle.id)}
                        disabled={joinBattle.isPending}
                      >
                        JOIN
                      </Button>
                    )}
                    <Link href={`/battles/${battle.id}`}>
                      <Button variant="outline" className="font-bold">VIEW</Button>
                    </Link>
                  </div>
                </motion.div>
              );
            })
          )}
        </div>
      </div>

      {/* Recent battles */}
      {(recentBattles as any[]).length > 0 && (
        <div>
          <h2 className="text-sm uppercase tracking-widest text-muted-foreground font-bold mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4" /> Recent Battles
          </h2>
          <div className="flex flex-col gap-2">
            {(recentBattles as any[]).slice(0, 5).map((battle: any) => {
              const winner = battle.players.find((p: any) => p.slot === battle.winnerSlot);
              return (
                <div key={battle.id} className="bg-card border border-border rounded-xl p-3 flex items-center justify-between opacity-70 hover:opacity-100 transition-opacity">
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-3">
                      {battle.cases.slice(0, 3).map((c: any, i: number) => (
                        <img key={i} src={c.image} alt="" className="w-10 h-10 object-contain" style={{ zIndex: 10 - i }} />
                      ))}
                    </div>
                    <div className="text-sm">
                      <span className="text-muted-foreground">{battle.playerCount}P • </span>
                      <span className="text-yellow-400 font-bold">{formatCoins(battle.totalCost)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {winner && (
                      <div className="text-xs text-muted-foreground">
                        Winner: <span className="text-green-400 font-bold">{winner.user?.username ?? "BOT"}</span>
                      </div>
                    )}
                    <Link href={`/battles/${battle.id}`}>
                      <Button variant="ghost" size="sm" className="text-xs">VIEW</Button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
