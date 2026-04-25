import { useGetMe, useGetInventory } from "@workspace/api-client-react";
import { formatCoins } from "../lib/utils";
import { Coins, Trophy, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { SkinCard } from "../components/SkinCard";

export default function Profile() {
  const { data: user } = useGetMe();
  const { data: inventory } = useGetInventory();

  if (!user) return null;

  return (
    <div className="flex flex-col gap-8 w-full max-w-5xl mx-auto">
      <div className="bg-card border border-border p-8 rounded-xl flex flex-col md:flex-row items-center gap-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
        
        <img 
          src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`} 
          alt={user.username} 
          className="w-32 h-32 rounded-full border-4 border-primary/50 object-cover bg-background relative z-10" 
        />
        
        <div className="flex flex-col gap-2 text-center md:text-left relative z-10 flex-1">
          <h1 className="text-4xl font-black">{user.username}</h1>
          <div className="text-muted-foreground flex items-center justify-center md:justify-start gap-1">
            <Clock className="w-4 h-4" /> Joined {formatDistanceToNow(new Date(user.createdAt))} ago
          </div>
        </div>

        <div className="flex gap-4 relative z-10 w-full md:w-auto">
          <div className="bg-background border border-border p-4 rounded-xl flex-1 md:flex-none md:w-48 text-center flex flex-col items-center justify-center">
            <div className="text-muted-foreground text-sm font-bold uppercase tracking-wider mb-1">Balance</div>
            <div className="text-2xl font-black text-yellow-500 flex items-center gap-1">
              <Coins className="w-5 h-5" /> {formatCoins(user.balance)}
            </div>
          </div>
          <div className="bg-background border border-border p-4 rounded-xl flex-1 md:flex-none md:w-48 text-center flex flex-col items-center justify-center">
            <div className="text-muted-foreground text-sm font-bold uppercase tracking-wider mb-1">Total Won</div>
            <div className="text-2xl font-black text-green-500 flex items-center gap-1">
              <Trophy className="w-5 h-5" /> {formatCoins(user.totalWinnings)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="text-2xl font-black uppercase tracking-wider">Recent Drops</h2>
        {!inventory || inventory.length === 0 ? (
          <div className="text-muted-foreground text-center py-12 bg-card border border-border rounded-xl">
            No drops yet. Go open some cases!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {inventory.slice(0, 10).map((item) => (
              <SkinCard key={item.id} skin={item.skin} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
