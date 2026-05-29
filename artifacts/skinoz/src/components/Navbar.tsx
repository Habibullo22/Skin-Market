import { Link, useLocation } from "wouter";
import {
  useGetMe,
  useDeposit,
  useLogout,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Coins,
  Package,
  Sword,
  ShoppingBag,
  Grid,
  Zap,
  Shield,
  LogOut,
  Sparkles,
} from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { formatCoins } from "../lib/utils";
import { useState } from "react";
import { useToast } from "../hooks/use-toast";

export function Navbar() {
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const deposit = useDeposit();
  const logout = useLogout();
  const { toast } = useToast();
  const [depositOpen, setDepositOpen] = useState(false);

  const handleDeposit = (amount: number) => {
    deposit.mutate(
      { data: { amount } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          toast({
            title: "Deposit Successful",
            description: `Added ${formatCoins(amount)} to your balance.`,
          });
          setDepositOpen(false);
        },
      },
    );
  };

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        queryClient.clear();
        setLocation("/login");
      },
    });
  };

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center px-4">
        <Link href="/" className="flex items-center gap-2 mr-8">
          <span className="text-2xl font-black tracking-tighter text-primary drop-shadow-[0_0_10px_rgba(235,75,75,0.5)]">
            SKINOZ
          </span>
        </Link>

        <div className="flex gap-6 flex-1">
          <Link href="/" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <Package className="w-4 h-4" /> Cases
          </Link>
          <Link href="/battles" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <Sword className="w-4 h-4" /> Battles
          </Link>
          <Link href="/upgrade" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <Zap className="w-4 h-4" /> Upgrade
          </Link>
          <Link href="/market" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <ShoppingBag className="w-4 h-4" /> Market
          </Link>
          <Link href="/inventory" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <Grid className="w-4 h-4" /> Inventory
          </Link>
          <Link href="/skins" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <Package className="w-4 h-4" /> Skins
          </Link>
          <Link href="/novelties" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
            <Sparkles className="w-4 h-4" /> Novelties
          </Link>
        </div>

        {user ? (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-secondary/50 px-3 py-1.5 rounded-md border border-border">
              <Coins className="w-4 h-4 text-yellow-500" />
              <span className="font-bold text-yellow-500">{formatCoins(user.balance)}</span>
            </div>

            <Dialog open={depositOpen} onOpenChange={setDepositOpen}>
              <DialogTrigger asChild>
                <Button variant="default" size="sm" className="bg-green-500 hover:bg-green-600 text-white font-bold border-none">
                  DEPOSIT
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-bold">Deposit Coins</DialogTitle>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-4 py-4">
                  {[100, 500, 1000, 5000].map((amount) => (
                    <Button
                      key={amount}
                      variant="outline"
                      className="h-20 flex flex-col gap-2 hover:border-primary hover:bg-primary/10 transition-all"
                      onClick={() => handleDeposit(amount)}
                      disabled={deposit.isPending}
                    >
                      <Coins className="w-6 h-6 text-yellow-500" />
                      <span className="font-bold">+{formatCoins(amount)}</span>
                    </Button>
                  ))}
                </div>
              </DialogContent>
            </Dialog>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                  <img
                    src={user.avatar}
                    alt={user.username}
                    className="w-8 h-8 rounded-md bg-secondary object-cover"
                  />
                  <span className="font-medium text-sm hidden sm:inline-block">
                    {user.username}
                  </span>
                  {user.isAdmin && (
                    <Shield className="w-3.5 h-3.5 text-primary" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => setLocation("/profile")}>
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLocation("/inventory")}>
                  Inventory
                </DropdownMenuItem>
                {user.isAdmin && (
                  <DropdownMenuItem onClick={() => setLocation("/admin")}>
                    <Shield className="w-4 h-4 mr-2" /> Admin Panel
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-500 focus:text-red-500">
                  <LogOut className="w-4 h-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <Link href="/login">
            <Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-bold border-none">
              Sign in
            </Button>
          </Link>
        )}
      </div>
    </nav>
  );
}
