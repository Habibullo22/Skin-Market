import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCoins(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function getRarityColor(rarity: string): string {
  switch (rarity) {
    case 'consumer': return '#b0c3d9';
    case 'industrial': return '#5e98d9';
    case 'milspec': return '#4b69ff';
    case 'restricted': return '#8847ff';
    case 'classified': return '#d32ce6';
    case 'covert': return '#eb4b4b';
    case 'contraband': return '#e4ae39';
    case 'gold': return '#e4ae39';
    default: return '#ffffff';
  }
}

export function getRarityGradient(rarity: string): string {
  const color = getRarityColor(rarity);
  return `linear-gradient(to top, ${color}40, transparent)`;
}
