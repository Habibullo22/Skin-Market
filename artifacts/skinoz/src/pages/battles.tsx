import { useListBattles, getListBattlesQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "../components/ui/button";
import { Coins, Users, Sword } from "lucide-react";
import { formatCoins } from "../lib/utils";

export default function Battles() {
  const { data: battles } = useListBattles({ status: "waiting" }, { query: { refetchInterval: 5000 } });

  return (
    <div className="flex flex-col gap-8 w-full max-w-6xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-black uppercase tracking-wider flex items-center gap-3">
          <Sword className="w-8 h-8 text-primary" /> Case Battles
        </h1>
        <Link href="/battles/new">
          <Button size="lg" className="font-bold shadow-[0_0_15px_rgba(235,75,75,0.4)] border-none">
            CREATE BATTLE
          </Button>
        </Link>
      </div>

      <div className="flex flex-col gap-4">
        {battles?.length === 0 ? (
          <div className="text-center py-20 bg-card border border-border rounded-xl">
            <Sword className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h2 className="text-2xl font-bold mb-2">No Active Battles</h2>
            <p className="text-muted-foreground mb-6">Create a battle and invite others to play.</p>
            <Link href="/battles/new">
              <Button size="lg">Create Battle</Button>
            </Link>
          </div>
        ) : (
          battles?.map((battle) => (
            <div key={battle.id} className="bg-card border border-border rounded-xl p-4 flex items-center justify-between hover:border-primary/50 transition-colors">
              <div className="flex items-center gap-6">
                <div className="flex -space-x-4">
                  {battle.cases.slice(0, 5).map((c, i) => (
                    <img key={i} src={c.image} alt={c.name} className="w-16 h-16 object-contain drop-shadow-md relative z-10 hover:z-20 hover:scale-110 transition-transform" />
                  ))}
                  {battle.cases.length > 5 && (
                    <div className="w-16 h-16 rounded bg-background/80 flex items-center justify-center font-bold relative z-20 border border-border">
                      +{battle.cases.length - 5}
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <div className="font-bold text-lg flex items-center gap-2">
                    <span className="uppercase text-muted-foreground text-sm tracking-wider">{battle.mode}</span>
                    <span>•</span>
                    <span className="text-yellow-500 flex items-center gap-1"><Coins className="w-4 h-4"/> {formatCoins(battle.totalCost)}</span>
                  </div>
                  <div className="text-sm text-muted-foreground flex items-center gap-1">
                    <Users className="w-4 h-4" /> {battle.players.filter(p => p.user || p.isBot).length} / {battle.playerCount} Players
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex gap-2">
                  {Array.from({length: battle.playerCount}).map((_, i) => {
                    const player = battle.players.find(p => p.slot === i);
                    return (
                      <div key={i} className={`w-12 h-12 rounded bg-background border ${player ? 'border-primary' : 'border-dashed border-muted-foreground'} flex items-center justify-center overflow-hidden`}>
                        {player?.user ? (
                          <img src={player.user.avatar} alt="User" className="w-full h-full object-cover" />
                        ) : player?.isBot ? (
                          <span className="text-xs font-bold text-muted-foreground">BOT</span>
                        ) : (
                          <span className="text-muted-foreground">?</span>
                        )}
                      </div>
                    )
                  })}
                </div>
                <Link href={`/battles/${battle.id}`}>
                  <Button variant="secondary" className="font-bold">VIEW</Button>
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
