import { Link } from "wouter";
import { type Case } from "@workspace/api-client-react";
import { formatCoins } from "../lib/utils";
import { Coins } from "lucide-react";

export function CaseCard({ caseItem }: { caseItem: Case }) {
  return (
    <Link href={`/cases/${caseItem.id}`}>
      <div className="group relative bg-card border border-border rounded-xl overflow-hidden cursor-pointer transition-all duration-300 hover:border-primary hover:shadow-[0_0_30px_rgba(235,75,75,0.15)] hover:-translate-y-1">
        {caseItem.tag && (
          <div className="absolute top-3 right-3 z-20 bg-primary text-primary-foreground text-[10px] font-black px-2 py-1 rounded tracking-wider shadow-[0_0_10px_rgba(235,75,75,0.5)]">
            {caseItem.tag}
          </div>
        )}
        
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity z-0" />

        <div className="p-6 flex flex-col items-center justify-center relative z-10">
          <div className="relative w-40 h-40 mb-4 flex items-center justify-center">
            <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <img 
              src={caseItem.image} 
              alt={caseItem.name} 
              className="w-32 h-32 object-contain drop-shadow-2xl transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-3" 
            />
          </div>
          
          <h3 className="text-lg font-bold text-center mb-1 group-hover:text-primary transition-colors">{caseItem.name}</h3>
          
          <div className="flex items-center gap-1 bg-background px-3 py-1.5 rounded-md border border-border group-hover:border-primary/30 transition-colors">
            <Coins className="w-4 h-4 text-yellow-500" />
            <span className="font-bold text-yellow-500">{formatCoins(caseItem.price)}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
