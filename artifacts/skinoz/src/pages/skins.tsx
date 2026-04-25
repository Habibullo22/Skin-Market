import { useState } from "react";
import { useListSkins } from "@workspace/api-client-react";
import { SkinCard } from "../components/SkinCard";
import { Input } from "../components/ui/input";
import { Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";

export default function Skins() {
  const [q, setQ] = useState("");
  const [rarity, setRarity] = useState("");
  const { data: skinsData } = useListSkins({ q, rarity: rarity === 'all' ? undefined : rarity, limit: 100 });

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card border border-border p-4 rounded-xl">
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search all skins..." 
            value={q} 
            onChange={(e) => setQ(e.target.value)}
            className="pl-10 bg-background border-none"
          />
        </div>
        <div className="flex gap-4">
          <Select value={rarity} onValueChange={setRarity}>
            <SelectTrigger className="w-[180px] bg-background border-none">
              <SelectValue placeholder="Any Rarity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any Rarity</SelectItem>
              <SelectItem value="consumer">Consumer</SelectItem>
              <SelectItem value="industrial">Industrial</SelectItem>
              <SelectItem value="milspec">Mil-Spec</SelectItem>
              <SelectItem value="restricted">Restricted</SelectItem>
              <SelectItem value="classified">Classified</SelectItem>
              <SelectItem value="covert">Covert</SelectItem>
              <SelectItem value="contraband">Contraband</SelectItem>
              <SelectItem value="gold">Gold (Rare Special)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {skinsData?.items.map((skin) => (
          <SkinCard key={skin.id} skin={skin} />
        ))}
      </div>
    </div>
  );
}
