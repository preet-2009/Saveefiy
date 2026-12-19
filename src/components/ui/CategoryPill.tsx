import {
  Utensils,
  Repeat,
  Bus,
  BookOpen,
  Film,
  ShoppingBag,
  HeartPulse,
  Smartphone,
  Tag,
} from 'lucide-react';
import type { ExpenseCategory } from '../../types/finance';
import { getCategoryMeta } from '../../lib/categories';

const ICON_MAP: Record<ExpenseCategory, typeof Tag> = {
  food_drinks: Utensils,
  subscriptions: Repeat,
  transport: Bus,
  study: BookOpen,
  entertainment: Film,
  shopping: ShoppingBag,
  health: HeartPulse,
  bills: Smartphone,
  other: Tag,
};

interface CategoryPillProps {
  category: ExpenseCategory;
  compact?: boolean;
}

export function CategoryPill({ category, compact = false }: CategoryPillProps) {
  const meta = getCategoryMeta(category);
  const Icon = ICON_MAP[category];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] text-zinc-200 font-medium whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <Icon className={compact ? 'w-2.5 h-2.5 text-white/80' : 'w-3 h-3 text-white/80'} aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}
