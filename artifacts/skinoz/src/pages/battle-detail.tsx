import { useState } from "react";
import { useParams } from "wouter";
import { useGetBattle, useJoinBattle, getGetBattleQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../components/ui/button";
import { formatCoins } from "../lib/utils";
import { Coins, Sword } from "lucide-react";
import { SkinCard } from "../components/SkinCard";

export default function BattleDetail() {
  const { battleId } = useParams();
  const { data: battle } = useGetBattle(battleId || "", { query: { enabled: !!battleId, refetchInterval: 3000 } });
  const joinBattle = useJoinBattle();
  const queryClient = useQueryClient();

  const handleJoin = (fillBots: boolean = false) => {
    if (!battleId) return;
    joinBattle.mutate(
      { battleId, data: { fillBots } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetBattleQueryKey(battleId) });
        }
      }
    );
  };

  if (!battle) return <div>Loading battle...</div>;

  return (
    <div className="flex flex-col gap-8 w-full max-w-6xl mx-auto">
      <div className="flex justify-between items-center bg-card border border-border p-4 rounded-xl">
        <div className="flex items-center gap-4">
          <div className="bg-primary/20 p-3 rounded-full">
            <Sword className="w-6 h-6 text-primary" />
          </div>
          <div>
            <div className="font-bold text-xl uppercase tracking-wider">Case Battle</div>
            <div className="text-sm text-muted-foreground uppercase">{battle.mode} mode • {battle.cases.length} Rounds</div>
          </div>
        </div>

        <div className="flex gap-4 items-center">
          <div className="text-xl font-bold text-yellow-500 flex items-center gap-2">
            <Coins className="w-6 h-6" /> {formatCoins(battle.totalCost)}
          </div>
          {battle.status === 'waiting' && (
            <div className="flex gap-2">
              <Button onClick={() => handleJoin(false)} className="font-bold px-8">JOIN BATTLE</Button>
              <Button onClick={() => handleJoin(true)} variant="secondary" className="font-bold">CALL BOTS</Button>
            </div>
          )}
        </div>
      </div>

      {/* Case Strip */}
      <div className="bg-card border border-border rounded-xl p-4 overflow-x-auto whitespace-nowrap flex gap-2 scrollbar-hide">
        {battle.cases.map((c, i) => (
          <div key={i} className="inline-block w-16 h-16 bg-background rounded border border-border flex-shrink-0 relative group">
            <img src={c.image} alt={c.name} className="w-full h-full object-contain p-2" />
            <div className="absolute inset-0 bg-background/90 opacity-0 group-hover:opacity-100 flex items-center justify-center text-xs font-bold transition-opacity">
              {i+1}
            </div>
          </div>
        ))}
      </div>

      {/* Players Columns */}
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${battle.playerCount}, minmax(0, 1fr))` }}>
        {Array.from({ length: battle.playerCount }).map((_, slotIndex) => {
          const player = battle.players.find(p => p.slot === slotIndex);
          
          return (
            <div key={slotIndex} className="flex flex-col gap-4">
              <div className={`bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center h-40 ${battle.winnerSlot === slotIndex ? 'border-yellow-500 shadow-[0_0_20px_rgba(234,179,8,0.3)]' : 'border-border'}`}>
                {player?.user ? (
                  <>
                    <img src={player.user.avatar} className="w-16 h-16 rounded-full mb-2 border-2 border-background" />
                    <div className="font-bold truncate w-full">{player.user.username}</div>
                  </>
                ) : player?.isBot ? (
                  <>
                    <div className="w-16 h-16 rounded-full mb-2 bg-muted flex items-center justify-center text-2xl font-black text-muted-foreground border-2 border-background">B</div>
                    <div className="font-bold text-muted-foreground">BOT</div>
                  </>
                ) : (
                  <div className="w-16 h-16 rounded-full border-2 border-dashed border-muted-foreground flex items-center justify-center text-muted-foreground font-bold mb-2">
                    Open
                  </div>
                )}
                
                {player && (
                  <div className="mt-2 text-yellow-500 font-bold flex items-center gap-1">
                    <Coins className="w-4 h-4"/> {formatCoins(player.totalValue)}
                  </div>
                )}
              </div>

              {/* Drops */}
              <div className="flex flex-col gap-2">
                {battle.rounds?.map((round) => {
                  const drop = round.drops.find(d => d.slot === slotIndex);
                  return drop ? (
                    <SkinCard key={round.roundIndex} skin={drop.skin} className="h-48" />
                  ) : (
                    <div key={round.roundIndex} className="h-48 bg-card border border-border rounded-lg border-dashed opacity-50" />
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
