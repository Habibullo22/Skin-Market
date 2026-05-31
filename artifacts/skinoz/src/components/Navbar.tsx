import { Link, useLocation } from "wouter";
import {
  useGetMe,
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
  Globe,
  Menu,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { formatCoins } from "../lib/utils";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { setLanguage } from "../i18n";

const LANGS = [
  { code: "en", label: "EN", flag: "🇬🇧" },
  { code: "ru", label: "RU", flag: "🇷🇺" },
  { code: "uz", label: "UZ", flag: "🇺🇿" },
];

export function Navbar() {
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const logout = useLogout();
  const { t, i18n } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        queryClient.clear();
        setLocation("/login");
      },
    });
  };

  const navLinks = [
    { href: "/", label: t("nav.cases"), icon: <Package className="w-4 h-4" /> },
    { href: "/battles", label: t("nav.battles"), icon: <Sword className="w-4 h-4" /> },
    { href: "/upgrade", label: t("nav.upgrade"), icon: <Zap className="w-4 h-4" /> },
    { href: "/market", label: t("nav.market"), icon: <ShoppingBag className="w-4 h-4" /> },
    { href: "/inventory", label: t("nav.inventory"), icon: <Grid className="w-4 h-4" /> },
    { href: "/skins", label: t("nav.skins"), icon: <Package className="w-4 h-4" /> },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center px-4 gap-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xl sm:text-2xl font-black tracking-tighter text-primary drop-shadow-[0_0_10px_rgba(235,75,75,0.5)]">
            SKINOZ
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden lg:flex gap-4 flex-1">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {l.icon} {l.label}
            </Link>
          ))}
        </div>

        <div className="flex-1 lg:flex-none" />

        {/* Right side */}
        {user ? (
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Balance */}
            <div className="flex items-center gap-1.5 bg-secondary/50 px-2 sm:px-3 py-1.5 rounded-md border border-border">
              <Coins className="w-4 h-4 text-yellow-500 flex-shrink-0" />
              <span className="font-bold text-yellow-500 text-sm">{formatCoins(user.balance)}</span>
            </div>

            {/* Deposit */}
            <Link href="/deposit">
              <Button
                variant="default"
                size="sm"
                className="bg-green-500 hover:bg-green-600 text-white font-bold border-none hidden sm:flex"
              >
                {t("nav.deposit")}
              </Button>
            </Link>

            {/* Language switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 hidden sm:flex">
                  <Globe className="w-4 h-4" />
                  <span className="text-xs font-bold">{i18n.language.toUpperCase()}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32">
                {LANGS.map((l) => (
                  <DropdownMenuItem
                    key={l.code}
                    onClick={() => setLanguage(l.code)}
                    className={i18n.language === l.code ? "bg-primary/10 font-bold" : ""}
                  >
                    {l.flag} {l.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Avatar menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                  <img
                    src={user.avatar}
                    alt={user.username}
                    className="w-8 h-8 rounded-md bg-secondary object-cover"
                  />
                  <span className="font-medium text-sm hidden xl:inline-block">{user.username}</span>
                  {user.isAdmin && <Shield className="w-3.5 h-3.5 text-primary" />}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setLocation("/profile")}>
                  {t("nav.profile")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLocation("/inventory")}>
                  {t("nav.inventory")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLocation("/deposit")} className="text-green-400 focus:text-green-400 lg:hidden">
                  <Coins className="w-4 h-4 mr-2" /> {t("nav.deposit")}
                </DropdownMenuItem>
                {user.isAdmin && (
                  <DropdownMenuItem onClick={() => setLocation("/admin")}>
                    <Shield className="w-4 h-4 mr-2" /> {t("nav.adminPanel")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                {/* Language in dropdown on mobile */}
                {LANGS.map((l) => (
                  <DropdownMenuItem
                    key={l.code}
                    onClick={() => setLanguage(l.code)}
                    className={`sm:hidden ${i18n.language === l.code ? "bg-primary/10 font-bold" : ""}`}
                  >
                    {l.flag} {l.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator className="sm:hidden" />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-red-500 focus:text-red-500"
                >
                  <LogOut className="w-4 h-4 mr-2" /> {t("nav.signOut")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Mobile menu button */}
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden p-2"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        ) : (
          <Link href="/login">
            <Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-bold border-none">
              {t("nav.signIn")}
            </Button>
          </Link>
        )}
      </div>

      {/* Mobile nav menu */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-border bg-background/98 px-4 py-3 flex flex-col gap-1">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="flex items-center gap-3 py-2.5 px-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              {l.icon} {l.label}
            </Link>
          ))}
          <Link
            href="/deposit"
            className="flex items-center gap-3 py-2.5 px-3 rounded-lg text-sm font-bold text-green-400 hover:bg-secondary/50 transition-colors"
            onClick={() => setMobileOpen(false)}
          >
            <Coins className="w-4 h-4" /> {t("nav.deposit")}
          </Link>
        </div>
      )}
    </nav>
  );
}
