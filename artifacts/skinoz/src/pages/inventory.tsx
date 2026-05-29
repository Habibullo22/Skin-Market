import { useState } from "react";
import { Link } from "wouter";
import {
  useGetInventory,
  useQuickSellItem,
  useCreateListing,
  useCancelListing,
  useWithdrawItem,
  getGetInventoryQueryKey,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { SkinCard } from "../components/SkinCard";
import { Button } from "../components/ui/button";
import { Coins, Grid, ExternalLink } from "lucide-react";
import { formatCoins } from "../lib/utils";
import { useToast } from "../hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";

export default function Inventory() {
  const { data: inventory } = useGetInventory();
  const quickSell = useQuickSellItem();
  const createListing = useCreateListing();
  const cancelListing = useCancelListing();
  const withdrawItem = useWithdrawItem();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [sellDialogOpen, setSellDialogOpen] = useState(false);
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [sellPrice, setSellPrice] = useState("");
  const [tradeLink, setTradeLink] = useState("");

  const handleQuickSell = (itemId: string, price: number) => {
    quickSell.mutate(
      { itemId },
      {
        onSuccess: () => {
          toast({ title: "Item Quick Sold", description: `You received ${formatCoins(price * 0.9)}` });
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
      },
    );
  };

  const handleCreateListing = () => {
    if (!selectedItem || !sellPrice) return;
    const price = parseFloat(sellPrice);
    if (isNaN(price) || price <= 0) {
      toast({ title: "Invalid price", variant: "destructive" });
      return;
    }
    createListing.mutate(
      { data: { inventoryItemId: selectedItem.id, price } },
      {
        onSuccess: () => {
          toast({ title: "Listed on Market", description: `Item listed for ${formatCoins(price)}` });
          setSellDialogOpen(false);
          setSelectedItem(null);
          setSellPrice("");
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
        },
      },
    );
  };

  const handleCancelListing = (listingId: string) => {
    cancelListing.mutate(
      { listingId },
      {
        onSuccess: () => {
          toast({ title: "Listing Cancelled", description: "Item returned to inventory." });
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
        },
      },
    );
  };

  const handleWithdraw = () => {
    if (!selectedItem || !tradeLink.trim()) {
      toast({ title: "Please enter your Steam trade link", variant: "destructive" });
      return;
    }
    withdrawItem.mutate(
      { itemId: selectedItem.id, data: { tradeLink: tradeLink.trim() } },
      {
        onSuccess: () => {
          toast({
            title: "Withdrawal Requested",
            description: "Your item has been submitted for Steam withdrawal. An admin will process your trade.",
          });
          setWithdrawDialogOpen(false);
          setSelectedItem(null);
          setTradeLink("");
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
        },
        onError: () => {
          toast({ title: "Withdrawal failed", variant: "destructive" });
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex items-center gap-3">
        <Grid className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-black uppercase tracking-wider">Your Inventory</h1>
      </div>

      {!inventory || inventory.length === 0 ? (
        <div className="text-center py-32 bg-card rounded-xl border border-border flex flex-col items-center">
          <div className="text-muted-foreground text-lg mb-6">Your inventory is empty.</div>
          <Link href="/">
            <Button size="lg" className="font-bold">Open Cases</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {inventory.map((item) => (
            <div key={item.id} className="relative">
              <SkinCard
                skin={item.skin}
                actions={
                  item.listed ? (
                    <Button
                      variant="destructive"
                      className="w-full font-bold"
                      onClick={() => handleCancelListing(item.id)}
                    >
                      Cancel Listing
                    </Button>
                  ) : (
                    <>
                      <Button
                        className="w-full bg-primary hover:bg-primary/90 text-white font-bold text-xs"
                        onClick={() => {
                          setSelectedItem(item);
                          setSellPrice(item.skin.price.toString());
                          setSellDialogOpen(true);
                        }}
                      >
                        Sell on Market
                      </Button>
                      <Button
                        variant="secondary"
                        className="w-full font-bold text-xs"
                        onClick={() => handleQuickSell(item.id, item.skin.price)}
                      >
                        Quick Sell ({formatCoins(item.skin.price * 0.9)})
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full font-bold text-xs border-green-500/50 text-green-400 hover:bg-green-500/10"
                        onClick={() => {
                          setSelectedItem(item);
                          setWithdrawDialogOpen(true);
                        }}
                      >
                        <ExternalLink className="w-3 h-3 mr-1" />
                        Withdraw to Steam
                      </Button>
                    </>
                  )
                }
              />
              {item.listed && (
                <div className="absolute top-2 right-2 bg-yellow-500/90 text-black px-2 py-1 rounded text-xs font-bold z-30">
                  Listed: {formatCoins(item.listingPrice!)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* List on Market Dialog */}
      <Dialog open={sellDialogOpen} onOpenChange={setSellDialogOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold">List on Market</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="flex flex-col gap-6 py-4">
              <div className="flex items-center justify-center">
                <img src={selectedItem.skin.image} alt={selectedItem.skin.name} className="w-32 h-24 object-contain" />
              </div>
              <div className="text-center">
                <div className="font-bold text-lg">{selectedItem.skin.name}</div>
                <div className="text-muted-foreground text-sm">Suggested price: {formatCoins(selectedItem.skin.price)}</div>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold">Price (Coins)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  className="bg-background border-border"
                />
              </div>
              <Button
                size="lg"
                className="w-full font-bold bg-primary hover:bg-primary/90"
                onClick={handleCreateListing}
                disabled={createListing.isPending}
              >
                List Item
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Withdraw to Steam Dialog */}
      <Dialog open={withdrawDialogOpen} onOpenChange={setWithdrawDialogOpen}>
        <DialogContent className="sm:max-w-md bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold flex items-center gap-2">
              <ExternalLink className="w-6 h-6 text-green-400" />
              Withdraw to Steam
            </DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="flex flex-col gap-6 py-4">
              <div className="flex items-center justify-center">
                <img src={selectedItem.skin.image} alt={selectedItem.skin.name} className="w-32 h-24 object-contain" />
              </div>
              <div className="text-center">
                <div className="font-bold text-lg">{selectedItem.skin.name}</div>
                <div className="text-muted-foreground text-sm">Value: {formatCoins(selectedItem.skin.price)}</div>
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 text-sm text-yellow-300">
                Your item will be removed from inventory. An admin will send the trade offer to your Steam account within 24 hours.
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-sm font-bold">Your Steam Trade Link</label>
                <Input
                  type="url"
                  placeholder="https://steamcommunity.com/tradeoffer/new/..."
                  value={tradeLink}
                  onChange={(e) => setTradeLink(e.target.value)}
                  className="bg-background border-border text-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Find this in Steam → Inventory → Trade Offers → Who can send me Trade Offers?
                </p>
              </div>
              <Button
                size="lg"
                className="w-full font-bold bg-green-600 hover:bg-green-700 text-white"
                onClick={handleWithdraw}
                disabled={withdrawItem.isPending || !tradeLink.trim()}
              >
                {withdrawItem.isPending ? "Submitting..." : "Submit Withdrawal Request"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
