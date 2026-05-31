import { useListCases, useGetStatsOverview, useGetTopPlayers } from "@workspace/api-client-react";
import { CaseCard } from "../components/CaseCard";
import { LiveDrops } from "../components/LiveDrops";
import { Coins, Users, Trophy, Package } from "lucide-react";
import { formatCoins } from "../lib/utils";
import { motion } from "framer-motion";

export default function Home() {
  const { data: cases } = useListCases();
  const { data: stats } = useGetStatsOverview();
  const { data: topPlayers } = useGetTopPlayers();

  return (
    <div className="flex flex-col gap-12 w-full">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-background via-card to-background border border-border min-h-[200px] flex flex-col items-center justify-center text-center py-12 px-6">
        {/* Glow orbs */}
        <div className="absolute top-0 left-1/4 w-72 h-72 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-72 h-72 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative z-10"
        >
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/30 text-primary text-xs font-bold px-4 py-1.5 rounded-full mb-4 uppercase tracking-widest">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            CS2 Skins Gambling Platform
          </div>
          <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-4 bg-gradient-to-b from-white to-white/60 bg-clip-text text-transparent">
            SKINOZ
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Open cases, battle rivals, and trade CS2 skins. Real odds, real rewards.
          </p>
        </motion.div>
      </div>

      <LiveDrops />

      {/* Stats */}
      {stats && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <div className="bg-card border border-border p-6 rounded-xl flex items-center gap-4 hover:border-primary/30 transition-colors">
            <div className="bg-primary/20 p-4 rounded-full text-primary shrink-0">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Total Cases Opened</div>
              <div className="text-2xl font-black">{stats.totalCasesOpened.toLocaleString()}</div>
            </div>
          </div>
          <div className="bg-card border border-border p-6 rounded-xl flex items-center gap-4 hover:border-yellow-500/30 transition-colors">
            <div className="bg-yellow-500/20 p-4 rounded-full text-yellow-500 shrink-0">
              <Trophy className="w-7 h-7" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Biggest Win</div>
              <div className="text-2xl font-black text-yellow-500">{formatCoins(stats.biggestWin.amount)}</div>
              <div className="text-xs text-muted-foreground truncate max-w-[180px]">{stats.biggestWin.username} • {stats.biggestWin.skinName}</div>
            </div>
          </div>
          <div className="bg-card border border-border p-6 rounded-xl flex items-center gap-4 hover:border-green-500/30 transition-colors">
            <div className="bg-green-500/20 p-4 rounded-full text-green-500 shrink-0">
              <Users className="w-7 h-7" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-bold uppercase tracking-wider">Online Now</div>
              <div className="text-2xl font-black">{stats.onlineCount.toLocaleString()}</div>
              <div className="text-xs text-green-400">● Live</div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Top Players */}
      {topPlayers && topPlayers.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-black tracking-wider uppercase flex items-center gap-2 text-muted-foreground">
            <Trophy className="w-5 h-5 text-yellow-500" /> Top Winners
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {topPlayers.map((player, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                className="bg-card border border-border p-4 rounded-xl flex flex-col items-center text-center gap-2 hover:border-yellow-500/30 transition-colors"
              >
                <div className="relative">
                  <img src={player.avatar} alt={player.username} className="w-14 h-14 rounded-full bg-background object-cover border-2 border-primary/30" />
                  {i === 0 && (
                    <div className="absolute -top-2 -right-2 text-base">👑</div>
                  )}
                </div>
                <div className="font-bold text-sm truncate w-full">{player.username}</div>
                <div className="flex items-center gap-1 text-xs text-yellow-500 font-bold">
                  <Coins className="w-3 h-3" /> {formatCoins(player.totalWinnings)}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Cases */}
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black tracking-wider uppercase flex items-center gap-3">
            <Package className="w-6 h-6 text-primary" /> Cases
            {cases && <span className="text-base font-normal text-muted-foreground">({cases.length})</span>}
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {cases?.map((c, i) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.5) }}
            >
              <CaseCard caseItem={c} />
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
