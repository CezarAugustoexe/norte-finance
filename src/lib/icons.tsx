import {
  Briefcase,
  Car,
  CircleEllipsis,
  CreditCard,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  PiggyBank,
  Plane,
  PlusCircle,
  Receipt,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Tag,
  Target,
  TrendingUp,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  home: Home,
  car: Car,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  "gamepad-2": Gamepad2,
  "shopping-bag": ShoppingBag,
  repeat: Repeat,
  receipt: Receipt,
  plane: Plane,
  "circle-ellipsis": CircleEllipsis,
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  store: Store,
  gift: Gift,
  "plus-circle": PlusCircle,
  landmark: Landmark,
  "piggy-bank": PiggyBank,
  wallet: Wallet,
  smartphone: Smartphone,
  "credit-card": CreditCard,
  target: Target,
  "shield-check": ShieldCheck,
  tag: Tag,
};

export const ICON_OPTIONS = Object.keys(ICON_MAP);

export function getLucideIcon(name: string | null | undefined): LucideIcon {
  if (!name) return Tag;
  return ICON_MAP[name] ?? Tag;
}

export const COLOR_SWATCHES = [
  "#059669",
  "#0D9488",
  "#2563EB",
  "#6366F1",
  "#8B5CF6",
  "#EC4899",
  "#EF4444",
  "#F97316",
  "#F59E0B",
  "#0EA5E9",
  "#1E293B",
  "#64748B",
];
