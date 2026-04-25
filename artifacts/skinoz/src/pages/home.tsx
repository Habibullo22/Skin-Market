import { useListCases, useGetStatsOverview, useGetTopPlayers } from "@workspace/api-client-react";
import { CaseCard } from "../components/CaseCard";
import { LiveDrops } from "../components/LiveDrops";
import { Coins, Users, Trophy } from "lucide-react";
import { formatCoins } from "../lib/utils";

export default function Home() {
  const { data: cases } = useListCases();
  const { data: stats } = useGetStatsOverview();
  const { data: topPlayers } = useGetTopPlayers();

  return (
    <div className="flex flex-col gap-12 w-full">
      <LiveDrops />

      {/* Hero / Stats */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-card border border-border p-6 rounded-xl flex items-center gap-4">
            <div className="bg-primary/20 p-4 rounded-full text-primary">
              <PackageIcon className="w-8 h-8" />
            </div>
            <div>
              <div className="text-sm text-muted-foreground font-bold">Total Cases Opened</div>
              <div className="text-2xl font-black">{stats.totalCasesOpened.toLocaleString()}</div>
            </div>
          </div>
          <div className="bg-card border border-border p-6 rounded-xl flex items-center gap-4">
            <div className="bg-yellow-500/20 p-4 rounded-full text-yellow-500">
              <Trophy className="w-8 h-8" />
            </div>
            <div>
              <div className="text-sm text-muted-foreground font-bold">Biggest Win</div>
              <div className="text-2xl font-black text-yellow-500">{formatCoins(stats.biggestWin.amount)}</div>
              <div className="text-xs text-muted-foreground">{stats.biggestWin.username} • {stats.biggestWin.skinName}</div>
            </div>
          </div>
          <div className="bg-card border border-border p-6 rounded-xl flex items-center gap-4">
            <div className="bg-green-500/20 p-4 rounded-full text-green-500">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <div className="text-sm text-muted-foreground font-bold">Online Now</div>
              <div className="text-2xl font-black">{stats.onlineCount.toLocaleString()}</div>
            </div>
          </div>
        </div>
      )}

      {/* Top Players */}
      {topPlayers && topPlayers.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-black tracking-wider uppercase flex items-center gap-2">
            <Trophy className="w-6 h-6 text-primary" /> Top Winners
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {topPlayers.map((player, i) => (
              <div key={i} className="bg-card border border-border p-4 rounded-xl flex flex-col items-center text-center gap-2">
                <img src={player.avatar} alt={player.username} className="w-16 h-16 rounded-full bg-background object-cover border-2 border-primary/50" />
                <div className="font-bold">{player.username}</div>
                <div className="flex items-center gap-1 text-sm text-yellow-500 font-bold">
                  <Coins className="w-3 h-3" /> {formatCoins(player.totalWinnings)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cases */}
      <div className="flex flex-col gap-6">
        <h2 className="text-3xl font-black tracking-wider uppercase text-center mb-4">Official Cases</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {cases?.map((c) => (
            <CaseCard key={c.id} caseItem={c} />
          ))}
        </div>
      </div>
    </div>
  );
}

function PackageIcon(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M16.5 9.4 7.5 4.21" />
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  )
}
