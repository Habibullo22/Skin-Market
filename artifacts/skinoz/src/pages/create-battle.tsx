import { useState } from "react";
import { useLocation } from "wouter";
import { useListCases, useCreateBattle, useGetMe } from "@workspace/api-client-react";
import { Button } from "../components/ui/button";
import { Coins, Plus, Minus, Sword } from "lucide-react";
import { formatCoins } from "../lib/utils";
import { useToast } from "../hooks/use-toast";

export default function CreateBattle() {
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const { data: cases } = useListCases();
  const createBattle = useCreateBattle();
  const { toast } = useToast();

  const [selectedCases, setSelectedCases] = useState<any[]>([]);
  const [playerCount, setPlayerCount] = useState<2|3|4>(2);
  const [mode, setMode] = useState<"standard"|"crazy"|"group">("standard");

  const totalCost = selectedCases.reduce((sum, c) => sum + c.price, 0);

  const handleAddCase = (c: any) => {
    if (selectedCases.length >= 30) {
      toast({ title: "Limit reached", description: "Maximum 30 cases per battle." });
      return;
    }
    setSelectedCases([...selectedCases, c]);
  };

  const handleRemoveCase = (index: number) => {
    setSelectedCases(selectedCases.filter((_, i) => i !== index));
  };

  const handleCreate = () => {
    if (selectedCases.length === 0) {
      toast({ title: "Select cases", description: "You must select at least one case." });
      return;
    }
    if (!user || user.balance < totalCost) {
      toast({ title: "Insufficient funds", description: "You don't have enough coins." });
      return;
    }

    createBattle.mutate(
      { data: { caseIds: selectedCases.map(c => c.id), playerCount, mode } },
      {
        onSuccess: (data) => {
          setLocation(`/battles/${data.id}`);
        }
      }
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full max-w-7xl mx-auto h-[calc(100vh-8rem)]">
      {/* Left: Case Selection */}
      <div className="flex-1 flex flex-col gap-6 overflow-hidden">
        <h1 className="text-2xl font-black uppercase">Select Cases</h1>
        <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 pb-12 pr-4 custom-scrollbar">
          {cases?.map(c => (
            <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-col items-center text-center hover:border-primary transition-colors cursor-pointer" onClick={() => handleAddCase(c)}>
              <img src={c.image} alt={c.name} className="w-24 h-24 object-contain mb-2" />
              <div className="text-sm font-bold truncate w-full">{c.name}</div>
              <div className="text-yellow-500 font-bold text-sm flex items-center justify-center gap-1 mt-1">
                <Coins className="w-3 h-3" /> {formatCoins(c.price)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Configuration & Summary */}
      <div className="w-full lg:w-96 flex flex-col gap-6 border-l border-border pl-8">
        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold uppercase tracking-wider">Players</h2>
          <div className="flex bg-card rounded-md border border-border overflow-hidden">
            {[2,3,4].map(num => (
              <button 
                key={num} 
                className={`flex-1 py-3 font-bold ${playerCount === num ? 'bg-primary text-white' : 'hover:bg-muted'}`}
                onClick={() => setPlayerCount(num as 2|3|4)}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-xl font-bold uppercase tracking-wider">Mode</h2>
          <div className="grid grid-cols-2 gap-2">
            {(['standard', 'crazy'] as const).map(m => (
              <button 
                key={m} 
                className={`py-3 rounded border font-bold uppercase text-sm ${mode === m ? 'border-primary text-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}
                onClick={() => setMode(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 flex flex-col min-h-0">
          <h2 className="text-xl font-bold uppercase tracking-wider mb-4">Selected ({selectedCases.length})</h2>
          <div className="flex-1 overflow-y-auto border border-border rounded-md bg-card p-2 flex flex-col gap-2">
            {selectedCases.length === 0 ? (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm">No cases selected</div>
            ) : (
              selectedCases.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-2 bg-background rounded border border-border">
                  <div className="flex items-center gap-2">
                    <img src={c.image} alt={c.name} className="w-8 h-8 object-contain" />
                    <div className="text-xs font-bold truncate w-24">{c.name}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-yellow-500 font-mono">{formatCoins(c.price)}</span>
                    <button onClick={() => handleRemoveCase(i)} className="text-destructive hover:text-destructive/80"><Minus className="w-4 h-4"/></button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 pt-4 border-t border-border">
          <div className="flex justify-between items-center text-xl font-black">
            <span>Total Cost</span>
            <span className="text-yellow-500 flex items-center gap-2">
              <Coins className="w-6 h-6" /> {formatCoins(totalCost)}
            </span>
          </div>
          <Button 
            size="lg" 
            className="w-full h-14 text-lg font-black tracking-wider" 
            onClick={handleCreate}
            disabled={selectedCases.length === 0 || createBattle.isPending}
          >
            <Sword className="w-5 h-5 mr-2" /> CREATE BATTLE
          </Button>
        </div>
      </div>
    </div>
  );
}
