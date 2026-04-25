import { type Skin } from "@workspace/api-client-react";
import { getRarityColor, getRarityGradient, formatCoins } from "../lib/utils";
import { Coins } from "lucide-react";

interface SkinCardProps {
  skin: Skin;
  actions?: React.ReactNode;
  className?: string;
  priceLabel?: string;
}

export function SkinCard({ skin, actions, className = "", priceLabel }: SkinCardProps) {
  const rarityColor = getRarityColor(skin.rarity);
  const rarityGradient = getRarityGradient(skin.rarity);

  return (
    <div 
      className={`group relative flex flex-col bg-card border border-border rounded-lg overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-[${rarityColor}] ${className}`}
      style={{
        background: `linear-gradient(to bottom, hsl(var(--card)), hsl(var(--card))), ${rarityGradient}`,
        backgroundSize: '100% 100%, 100% 100%',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <div className="absolute top-0 left-0 w-full h-1" style={{ backgroundColor: rarityColor }} />
      
      <div className="p-3 flex justify-between items-start z-10">
        <div className="text-xs font-mono font-bold text-muted-foreground bg-black/40 px-1.5 py-0.5 rounded">
          {skin.wear}
        </div>
        {skin.statTrak && (
          <div className="text-xs font-mono font-bold text-orange-400 bg-orange-400/10 px-1.5 py-0.5 rounded border border-orange-400/20">
            ST™
          </div>
        )}
      </div>

      <div className="flex-1 flex items-center justify-center p-4 z-10 relative">
        <div className="absolute inset-0 opacity-0 group-hover:opacity-20 transition-opacity duration-500" 
             style={{ background: `radial-gradient(circle at center, ${rarityColor}, transparent 70%)` }} />
        <img 
          src={skin.image} 
          alt={skin.name} 
          className="w-32 h-24 object-contain drop-shadow-2xl transition-transform duration-500 group-hover:scale-110" 
          loading="lazy"
        />
      </div>

      <div className="p-4 flex flex-col gap-1 z-10 bg-gradient-to-t from-background/90 to-transparent pt-8">
        <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider truncate">
          {skin.weapon}
        </div>
        <div className="font-bold text-sm truncate" style={{ color: rarityColor }}>
          {skin.name}
        </div>
        
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/50">
          <div className="flex items-center gap-1">
            {priceLabel && <span className="text-xs text-muted-foreground mr-1">{priceLabel}</span>}
            <Coins className="w-3.5 h-3.5 text-yellow-500" />
            <span className="font-mono font-bold text-yellow-500">{formatCoins(skin.price)}</span>
          </div>
        </div>
      </div>

      {actions && (
        <div className="absolute inset-0 bg-background/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2 p-4 z-20">
          {actions}
        </div>
      )}
    </div>
  );
}
