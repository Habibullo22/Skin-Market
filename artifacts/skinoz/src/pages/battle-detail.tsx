import { useState } from "react";
import { useParams, Link } from "wouter";
import { useGetBattle, useGetMe, useJoinBattle, getGetBattleQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../components/ui/button";
import { formatCoins } from "../lib/utils";
import { Coins, Sword, Trophy, Clock, CheckCircle, ArrowLeft, Bot } from "lucide-react";
import { SkinCard } from "../components/SkinCard";
import { motion, AnimatePresence } from "framer-motion";

export default function BattleDetail() {
  const { battleId } = useParams();
  const { data: battle } = useGetBattle(battleId || "", { query: { enabled: !!battleId, refetchInterval: 3000 } });
  const { data: me } = useGetMe();
  const joinBattle = useJoinBattle();
  const queryClient = useQueryClient();
  const [joining, setJoining] = useState(false);

  const handleJoin = (fillBots: boolean = false) => {
    if (!battleId || joining) return;
    setJoining(true);
    joinBattle.mutate(
      { battleId, data: { fillBots } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetBattleQueryKey(battleId) });
          setJoining(false);
        },
        onError: () => setJoining(false),
      }
    );
  };

  if (!battle) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Sword className="w-10 h-10 animate-pulse" />
          <span>Loading battle...</span>
        </div>
      </div>
    );
  }

  const alreadyIn = battle.players.some((p: any) => p.user?.id === me?.id);
  const filledSlots = battle.players.filter((p: any) => p.user || p.isBot).length;
  const open = filledSlots < battle.playerCount;
  const isFinished = battle.status === "completed";
  const isRunning = battle.status === "in_progress";

  return (
    <div className="flex flex-col gap-6 w-full max-w-6xl mx-auto">
      {/* Back */}
      <Link href="/battles">
        <button className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Battles
        </button>
      </Link>

      {/* Header */}
      <div className="bg-card border border-border rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
        <div className="flex items-center gap-4">
          <div className="bg-primary/20 p-3 rounded-full shrink-0">
            <Sword className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="font-bold text-xl uppercase tracking-wider flex items-center gap-2">
              Case Battle
              {isRunning && (
                <span className="text-xs bg-green-500/20 text-green-400 border border-green-500/30 px-2 py-0.5 rounded-full font-normal normal-case flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                  Live
                </span>
              )}
              {isFinished && (
                <span className="text-xs bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-2 py-0.5 rounded-full font-normal normal-case flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> Finished
                </span>
              )}
              {battle.status === "waiting" && (
                <span className="text-xs bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded-full font-normal normal-case flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Waiting
                </span>
              )}
            </div>
            <div className="text-sm text-muted-foreground uppercase">
              {battle.mode} mode • {battle.cases.length} round{battle.cases.length !== 1 ? "s" : ""} • {battle.playerCount} players
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <div className="text-xl font-bold text-yellow-500 flex items-center gap-2 bg-yellow-500/10 px-4 py-2 rounded-lg border border-yellow-500/20">
            <Coins className="w-5 h-5" /> {formatCoins(battle.totalCost)}
          </div>
          {battle.status === "waiting" && !alreadyIn && open && (
            <Button onClick={() => handleJoin(false)} disabled={joining} className="font-bold px-6">
              {joining ? "Joining..." : "JOIN BATTLE"}
            </Button>
          )}
          {battle.status === "waiting" && !alreadyIn && !open && (
            <Button onClick={() => handleJoin(true)} disabled={joining} variant="outline" className="font-bold px-6">
              {joining ? "Starting..." : "START WITH BOTS"}
            </Button>
          )}
          {alreadyIn && battle.status === "waiting" && (
            <div className="text-sm text-green-400 font-bold flex items-center gap-1">
              <CheckCircle className="w-4 h-4" /> You're in!
            </div>
          )}
        </div>
      </div>

      {/* Case Strip */}
      <div className="bg-card border border-border rounded-xl p-4 flex gap-2 overflow-x-auto">
        {battle.cases.map((c: any, i: number) => (
          <div key={i} className="relative shrink-0 w-16 h-16 bg-background rounded-lg border border-border overflow-hidden group">
            <img src={c.image} alt={c.name} className="w-full h-full object-contain p-1" />
            <div className="absolute inset-0 bg-background/90 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-bold transition-opacity rounded-lg">
              #{i + 1}
            </div>
          </div>
        ))}
      </div>

      {/* Winner Banner */}
      <AnimatePresence>
        {isFinished && battle.winnerSlot != null && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-yellow-500/10 border border-yellow-500/40 rounded-xl p-4 flex items-center gap-3"
          >
            <Trophy className="w-8 h-8 text-yellow-500 shrink-0" />
            <div>
              <div className="font-bold text-yellow-400 text-lg">Battle Finished!</div>
              <div className="text-sm text-muted-foreground">
                {(() => {
                  const winner = battle.players.find((p: any) => p.slot === battle.winnerSlot);
                  if (!winner) return "Winner determined";
                  return winner.isBot ? "BOT wins!" : `${winner.user?.username ?? "Unknown"} wins!`;
                })()}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Player Columns */}
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: `repeat(${battle.playerCount}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: battle.playerCount }).map((_, slotIndex) => {
          const player = battle.players.find((p: any) => p.slot === slotIndex);
          const isWinner = isFinished && battle.winnerSlot === slotIndex;

          return (
            <div key={slotIndex} className="flex flex-col gap-3">
              {/* Player card */}
              <motion.div
                animate={isWinner ? { boxShadow: ["0 0 0px rgba(234,179,8,0)", "0 0 24px rgba(234,179,8,0.4)", "0 0 0px rgba(234,179,8,0)"] } : {}}
                transition={{ duration: 1.5, repeat: Infinity }}
                className={`bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center min-h-[140px] relative transition-colors ${
                  isWinner
                    ? "border-yellow-500 bg-yellow-500/5"
                    : "border-border"
                }`}
              >
                {isWinner && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-yellow-500 text-black text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
                    <Trophy className="w-3 h-3" /> Winner
                  </div>
                )}

                {player?.user ? (
                  <>
                    <img
                      src={player.user.avatar}
                      className="w-14 h-14 rounded-full mb-2 border-2 border-border object-cover"
                      alt={player.user.username}
                    />
                    <div className="font-bold truncate w-full text-sm">{player.user.username}</div>
                    {player.user.id === me?.id && (
                      <div className="text-xs text-primary font-bold mt-0.5">You</div>
                    )}
                  </>
                ) : player?.isBot ? (
                  <>
                    <div className="w-14 h-14 rounded-full mb-2 bg-muted flex items-center justify-center border-2 border-border">
                      <Bot className="w-7 h-7 text-muted-foreground" />
                    </div>
                    <div className="font-bold text-muted-foreground text-sm">BOT</div>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 rounded-full border-2 border-dashed border-muted-foreground/40 flex items-center justify-center mb-2 text-muted-foreground/40">
                      <span className="text-xl font-black">?</span>
                    </div>
                    <div className="text-muted-foreground text-xs font-bold">Empty Slot</div>
                    {battle.status === "waiting" && !alreadyIn && (
                      <Button size="sm" className="mt-2 text-xs h-7" onClick={() => handleJoin(false)} disabled={joining}>
                        Join
                      </Button>
                    )}
                  </>
                )}

                {player && (
                  <div className="mt-2 text-yellow-500 font-bold flex items-center gap-1 text-sm">
                    <Coins className="w-3.5 h-3.5" /> {formatCoins(player.totalValue)}
                  </div>
                )}
              </motion.div>

              {/* Drops for this slot */}
              <div className="flex flex-col gap-2">
                {battle.rounds?.map((round: any) => {
                  const drop = round.drops.find((d: any) => d.slot === slotIndex);
                  return drop ? (
                    <motion.div
                      key={round.roundIndex}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: round.roundIndex * 0.05 }}
                    >
                      <SkinCard skin={drop.skin} className="h-44" />
                    </motion.div>
                  ) : (
                    <div
                      key={round.roundIndex}
                      className="h-44 bg-card border border-border border-dashed rounded-lg opacity-40 flex items-center justify-center text-muted-foreground text-xs"
                    >
                      Round {round.roundIndex + 1}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
