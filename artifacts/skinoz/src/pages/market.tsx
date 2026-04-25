import { useState } from "react";
import { useListMarket, useBuyListing, useGetMe, getGetMeQueryKey, getListMarketQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { SkinCard } from "../components/SkinCard";
import { Button } from "../components/ui/button";
import { Coins, Filter, Search } from "lucide-react";
import { formatCoins } from "../lib/utils";
import { useToast } from "../hooks/use-toast";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";

export default function Market() {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("price_asc");
  const { data: marketData } = useListMarket({ q, sort: sort as any });
  const buyListing = useBuyListing();
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleBuy = (listingId: string, price: number) => {
    if (!user) return;
    if (user.balance < price) {
      toast({ title: "Insufficient balance", variant: "destructive" });
      return;
    }

    buyListing.mutate(
      { listingId },
      {
        onSuccess: () => {
          toast({ title: "Purchase successful", description: "Skin added to your inventory." });
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListMarketQueryKey() });
        }
      }
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card border border-border p-4 rounded-xl">
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search skins..." 
            value={q} 
            onChange={(e) => setQ(e.target.value)}
            className="pl-10 bg-background border-none"
          />
        </div>
        <div className="flex gap-4">
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-[180px] bg-background border-none">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="price_asc">Lowest Price</SelectItem>
              <SelectItem value="price_desc">Highest Price</SelectItem>
              <SelectItem value="newest">Newest First</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!marketData || marketData.items.length === 0 ? (
        <div className="text-center py-32 bg-card rounded-xl border border-border">
          <div className="text-muted-foreground text-lg">No listings found.</div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {marketData.items.map((listing) => (
            <SkinCard 
              key={listing.id} 
              skin={listing.skin} 
              actions={
                <Button 
                  className="w-full bg-primary hover:bg-primary/90 text-white font-bold"
                  onClick={() => handleBuy(listing.id, listing.price)}
                  disabled={buyListing.isPending}
                >
                  Buy for {formatCoins(listing.price)}
                </Button>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
