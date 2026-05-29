import { useState } from "react";
import {
  useListNovelties,
  useListNoveltyInventory,
  useBuyNovelty,
  getGetMeQueryKey,
  getListNoveltyInventoryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "../hooks/use-toast";
import { formatCoins } from "../lib/utils";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs";
import { ShoppingCart, Sparkles, Music, Pin, Shirt, Paintbrush } from "lucide-react";

type Category = "all" | "sticker" | "music_kit" | "pin" | "patch" | "graffiti";

const CATEGORIES: { id: Category; label: string; icon: React.ReactNode }[] = [
  { id: "all", label: "All", icon: <Sparkles className="w-4 h-4" /> },
  { id: "sticker", label: "Stickers", icon: <Paintbrush className="w-4 h-4" /> },
  { id: "music_kit", label: "Music Kits", icon: <Music className="w-4 h-4" /> },
  { id: "pin", label: "Pins", icon: <Pin className="w-4 h-4" /> },
  { id: "patch", label: "Patches", icon: <Shirt className="w-4 h-4" /> },
  { id: "graffiti", label: "Graffiti", icon: <Paintbrush className="w-4 h-4" /> },
];

const RARITY_COLORS: Record<string, string> = {
  consumer: "text-gray-400 border-gray-400/30 bg-gray-400/10",
  industrial: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  milspec: "text-blue-500 border-blue-500/30 bg-blue-500/10",
  restricted: "text-purple-400 border-purple-400/30 bg-purple-400/10",
  classified: "text-pink-400 border-pink-400/30 bg-pink-400/10",
  covert: "text-red-400 border-red-400/30 bg-red-400/10",
  contraband: "text-yellow-400 border-yellow-400/30 bg-yellow-400/10",
};

const RARITY_GLOW: Record<string, string> = {
  consumer: "",
  industrial: "",
  milspec: "hover:shadow-[0_0_18px_rgba(59,130,246,0.3)]",
  restricted: "hover:shadow-[0_0_18px_rgba(168,85,247,0.35)]",
  classified: "hover:shadow-[0_0_18px_rgba(236,72,153,0.4)]",
  covert: "hover:shadow-[0_0_22px_rgba(239,68,68,0.45)]",
  contraband: "hover:shadow-[0_0_22px_rgba(234,179,8,0.45)]",
};

const RARITY_BORDER: Record<string, string> = {
  consumer: "border-border",
  industrial: "border-blue-400/20",
  milspec: "border-blue-500/30",
  restricted: "border-purple-400/30",
  classified: "border-pink-400/35",
  covert: "border-red-400/40",
  contraband: "border-yellow-400/50",
};

export default function Novelties() {
  const [activeCategory, setActiveCategory] = useState<Category>("all");
  const [buying, setBuying] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: novelties = [], isLoading } = useListNovelties(
    activeCategory !== "all" ? { category: activeCategory } : {},
  );

  const { data: inventory = [] } = useListNoveltyInventory();

  const buyMutation = useBuyNovelty();

  const ownedIds = new Set(inventory.map((i) => i.noveltyId));

  const handleBuy = (noveltyId: string, name: string, price: number) => {
    setBuying(noveltyId);
    buyMutation.mutate(
      { noveltyId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListNoveltyInventoryQueryKey() });
          toast({
            title: "Purchase Successful!",
            description: `${name} added to your collection.`,
          });
        },
        onError: (err: any) => {
          const status = err?.response?.status;
          toast({
            title: "Purchase Failed",
            description: status === 402 ? "Insufficient balance." : "Something went wrong.",
            variant: "destructive",
          });
        },
        onSettled: () => setBuying(null),
      },
    );
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Sparkles className="w-7 h-7 text-primary" />
          <h1 className="text-3xl font-black tracking-tight">Novelties</h1>
        </div>
        <p className="text-muted-foreground">
          CS2 novelty items — stickers, music kits, pins, patches, and graffiti.
        </p>
      </div>

      <Tabs value={activeCategory} onValueChange={(v) => setActiveCategory(v as Category)} className="mb-8">
        <TabsList className="bg-secondary/50 border border-border flex-wrap h-auto gap-1 p-1">
          {CATEGORIES.map((cat) => (
            <TabsTrigger
              key={cat.id}
              value={cat.id}
              className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-white"
            >
              {cat.icon}
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 15 }).map((_, i) => (
            <div key={i} className="rounded-lg bg-card border border-border animate-pulse aspect-[3/4]" />
          ))}
        </div>
      ) : novelties.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          No novelties found in this category.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {novelties.map((item) => {
            const owned = ownedIds.has(item.id);
            const isBuying = buying === item.id;
            return (
              <div
                key={item.id}
                className={`group relative rounded-lg bg-card border transition-all duration-200 overflow-hidden flex flex-col ${RARITY_BORDER[item.rarity] ?? "border-border"} ${RARITY_GLOW[item.rarity] ?? ""}`}
              >
                <div className="relative bg-gradient-to-b from-secondary/40 to-secondary/10 p-3 flex items-center justify-center aspect-square">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-contain drop-shadow-lg transition-transform duration-200 group-hover:scale-105"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        "https://placehold.co/256x256/1a1a2e/555?text=?";
                    }}
                  />
                  {owned && (
                    <div className="absolute top-1.5 right-1.5 bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      OWNED
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 p-2 flex-1">
                  <p className="text-[11px] font-medium leading-tight line-clamp-2 text-foreground">
                    {item.name}
                  </p>
                  <div className="flex items-center justify-between mt-auto pt-1">
                    <Badge
                      variant="outline"
                      className={`text-[9px] capitalize px-1 py-0 ${RARITY_COLORS[item.rarity] ?? ""}`}
                    >
                      {item.rarity}
                    </Badge>
                    <span className="text-yellow-500 font-bold text-xs">
                      {formatCoins(item.price)}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    className="w-full h-7 text-xs mt-1 gap-1"
                    disabled={isBuying || buyMutation.isPending}
                    onClick={() => handleBuy(item.id, item.name, item.price)}
                  >
                    <ShoppingCart className="w-3 h-3" />
                    {isBuying ? "Buying…" : "Buy"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {inventory.length > 0 && (
        <div className="mt-12">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            My Collection
            <span className="text-sm font-normal text-muted-foreground ml-1">
              ({inventory.length} item{inventory.length !== 1 ? "s" : ""})
            </span>
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
            {inventory.map((inv) => (
              <div
                key={inv.id}
                className={`rounded-lg bg-card border p-2 flex flex-col items-center gap-1 ${RARITY_BORDER[inv.novelty.rarity] ?? "border-border"}`}
              >
                <img
                  src={inv.novelty.image}
                  alt={inv.novelty.name}
                  className="w-14 h-14 object-contain"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      "https://placehold.co/64x64/1a1a2e/555?text=?";
                  }}
                />
                <p className="text-[9px] text-center text-muted-foreground line-clamp-2 leading-tight">
                  {inv.novelty.name}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
