import type { CustomCategoryRule, ExpenseCategory, RecurringFrequency } from '../types/finance';

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  keywords: string[];
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'food_drinks',
    label: 'Food & Drinks',
    shortLabel: 'Food',
    color: '#f59e0b',
    bgClass: 'bg-solar/15',
    textClass: 'text-solar',
    borderClass: 'border-solar/35',
    keywords: [
      'coffee',
      'latte',
      'espresso',
      'cappuccino',
      'iced coffee',
      'starbucks',
      'cafe',
      'chai',
      'tea',
      'boba',
      'juice',
      'smoothie',
      'shake',
      'snack',
      'snacks',
      'chips',
      'cookie',
      'cookies',
      'pastry',
      'donut',
      'burger',
      'pizza',
      'fries',
      'momos',
      'samosa',
      'maggi',
      'sandwich',
      'noodles',
      'biryani',
      'lunch',
      'dinner',
      'breakfast',
      'meal',
      'food',
      'canteen',
      'mess',
      'bakery',
      'ice cream',
      'swiggy',
      'zomato',
      'ubereats',
      'doordash',
      'mcdonald',
      'kfc',
      'domino',
      'subway',
      'grocery',
      'groceries',
      'blinkit',
      'zepto',
      'instamart',
      'water bottle',
      'soda',
      'coke',
    ],
  },
  {
    id: 'subscriptions',
    label: 'Subscriptions',
    shortLabel: 'Subs',
    color: '#818cf8',
    bgClass: 'bg-indigoAccent/15',
    textClass: 'text-indigoAccent',
    borderClass: 'border-indigoAccent/35',
    keywords: [
      'spotify',
      'netflix',
      'youtube premium',
      'prime',
      'amazon prime',
      'disney',
      'hotstar',
      'hulu',
      'icloud',
      'google one',
      'apple music',
      'notion',
      'chatgpt',
      'canva',
      'subscription',
      'sub',
      'membership',
      'patreon',
      'twitch',
      'crunchyroll',
      'xbox pass',
      'game pass',
      'playstation plus',
      'ps plus',
      'duolingo',
      'adobe',
      'figma',
      'copilot',
    ],
  },
  {
    id: 'transport',
    label: 'Transport',
    shortLabel: 'Transit',
    color: '#38bdf8',
    bgClass: 'bg-glacial/15',
    textClass: 'text-glacial',
    borderClass: 'border-glacial/35',
    keywords: [
      'uber',
      'ola',
      'rapido',
      'lyft',
      'auto',
      'rickshaw',
      'cab',
      'taxi',
      'metro',
      'bus',
      'train',
      'tram',
      'subway pass',
      'bus pass',
      'transit',
      'commute',
      'fuel',
      'petrol',
      'gas',
      'diesel',
      'parking',
      'toll',
      'bike',
      'scooter',
      'flight',
      'bus ticket',
      'train ticket',
      'flight ticket',
      'metro ticket',
      'metro card',
      'metro recharge',
    ],
  },
  {
    id: 'study',
    label: 'Study & Supplies',
    shortLabel: 'Study',
    color: '#2dd4bf',
    bgClass: 'bg-aurora/15',
    textClass: 'text-aurora',
    borderClass: 'border-aurora/35',
    keywords: [
      'book',
      'books',
      'textbook',
      'notebook',
      'notebooks',
      'pen',
      'pens',
      'pencil',
      'stationery',
      'xerox',
      'print',
      'prints',
      'printing',
      'photocopy',
      'binder',
      'exam',
      'course',
      'udemy',
      'coursera',
      'tuition',
      'lab',
      'assignment',
      'calculator',
      'library',
      'folder',
      'backpack',
    ],
  },
  {
    id: 'entertainment',
    label: 'Entertainment',
    shortLabel: 'Fun',
    color: '#fb7185',
    bgClass: 'bg-coral/15',
    textClass: 'text-coral',
    borderClass: 'border-coral/35',
    keywords: [
      'movie',
      'movies',
      'cinema',
      'theatre',
      'concert',
      'show',
      'game',
      'games',
      'steam',
      'gaming',
      'arcade',
      'bowling',
      'karaoke',
      'party',
      'hangout',
      'outing',
      'club',
      'festival',
      'event',
      'movie ticket',
      'bookmyshow',
    ],
  },
  {
    id: 'shopping',
    label: 'Shopping',
    shortLabel: 'Shop',
    color: '#f472b6',
    bgClass: 'bg-coral/12',
    textClass: 'text-ink',
    borderClass: 'border-line-strong',
    keywords: [
      'shirt',
      't-shirt',
      'tshirt',
      'jeans',
      'shoes',
      'sneakers',
      'hoodie',
      'jacket',
      'clothes',
      'amazon',
      'flipkart',
      'myntra',
      'meesho',
      'charger',
      'cable',
      'earphones',
      'headphones',
      'phone case',
      'gift',
      'makeup',
      'skincare',
      'shopping',
      'accessory',
      'watch',
    ],
  },
  {
    id: 'health',
    label: 'Health & Wellness',
    shortLabel: 'Health',
    color: '#34d399',
    bgClass: 'bg-aurora/12',
    textClass: 'text-aurora',
    borderClass: 'border-aurora/30',
    keywords: [
      'medicine',
      'meds',
      'pharmacy',
      'doctor',
      'clinic',
      'dentist',
      'gym',
      'gym membership',
      'fitness',
      'protein',
      'vitamins',
      'bandage',
      'haircut',
      'salon',
      'barber',
      'yoga',
      'soap',
      'shampoo',
      'toothpaste',
    ],
  },
  {
    id: 'bills',
    label: 'Bills & Recharge',
    shortLabel: 'Bills',
    color: '#60a5fa',
    bgClass: 'bg-glacial/12',
    textClass: 'text-glacial',
    borderClass: 'border-glacial/30',
    keywords: [
      'recharge',
      'mobile',
      'phone bill',
      'wifi',
      'wi-fi',
      'internet',
      'broadband',
      'electricity',
      'water bill',
      'rent',
      'hostel',
      'laundry',
      'data pack',
      'sim',
      'bill',
      'utilities',
    ],
  },
  {
    id: 'other',
    label: 'Other',
    shortLabel: 'Other',
    color: '#94a3b8',
    bgClass: 'bg-subtle',
    textClass: 'text-ink-secondary',
    borderClass: 'border-line-strong',
    keywords: [],
  },
];

export const CATEGORY_MAP: Record<ExpenseCategory, CategoryMeta> = CATEGORY_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ExpenseCategory, CategoryMeta>,
);

export function getCategoryMeta(id: ExpenseCategory): CategoryMeta {
  return CATEGORY_MAP[id] ?? CATEGORY_MAP.other;
}

const CATEGORY_ALIASES: Array<{ aliases: string[]; category: ExpenseCategory }> = [
  { aliases: ['food', 'foods', 'drink', 'drinks', 'coffee', 'snacks', 'eating', 'dining', 'cafe'], category: 'food_drinks' },
  { aliases: ['subscription', 'subscriptions', 'sub', 'subs', 'membership'], category: 'subscriptions' },
  { aliases: ['transport', 'transit', 'travel', 'commute', 'ride', 'rides'], category: 'transport' },
  { aliases: ['study', 'studies', 'school', 'college', 'supplies', 'books', 'stationery', 'education'], category: 'study' },
  { aliases: ['entertainment', 'fun', 'movie', 'movies', 'gaming', 'games'], category: 'entertainment' },
  { aliases: ['shopping', 'shop', 'clothes', 'gear'], category: 'shopping' },
  { aliases: ['health', 'wellness', 'medical', 'gym', 'fitness'], category: 'health' },
  { aliases: ['bill', 'bills', 'recharge', 'utilities', 'rent', 'wifi', 'internet'], category: 'bills' },
  { aliases: ['other', 'misc', 'general'], category: 'other' },
];

export function resolveCategoryFromLabel(text: string): ExpenseCategory | null {
  const lower = text.trim().toLowerCase();
  for (const entry of CATEGORY_ALIASES) {
    if (entry.aliases.some((a) => lower === a || lower.includes(a))) {
      return entry.category;
    }
  }
  return null;
}

export interface AutoCategoryResult {
  category: ExpenseCategory;
  matchedKeyword?: string;
  fromCustomRule: boolean;
}

export function categorizeExpense(
  title: string,
  customRules: CustomCategoryRule[] = [],
): AutoCategoryResult {
  const lower = title.toLowerCase();

  // 1. Check user-taught custom rules first (longest keyword wins).
  const sortedCustom = [...customRules].sort((a, b) => b.keyword.length - a.keyword.length);
  for (const rule of sortedCustom) {
    const kw = rule.keyword.trim().toLowerCase();
    if (kw && lower.includes(kw)) {
      return { category: rule.category, matchedKeyword: kw, fromCustomRule: true };
    }
  }

  // 2. Score built-in keywords with word-boundary awareness.
  let bestCategory: ExpenseCategory = 'other';
  let bestScore = 0;
  let bestKeyword: string | undefined;

  for (const meta of CATEGORY_LIST) {
    for (const kw of meta.keywords) {
      if (!lower.includes(kw)) continue;
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordBoundary = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      const isWholeWord = wordBoundary.test(lower);
      const score = (isWholeWord ? 10 : 4) + kw.length;
      if (score > bestScore) {
        bestScore = score;
        bestCategory = meta.id;
        bestKeyword = kw;
      }
    }
  }

  return { category: bestCategory, matchedKeyword: bestKeyword, fromCustomRule: false };
}

export function detectRecurringFrequency(text: string): RecurringFrequency | null {
  const lower = text.toLowerCase();
  if (/\b(daily|every\s*day|each\s*day|per\s*day)\b/.test(lower)) return 'daily';
  if (/\b(weekly|every\s*week|each\s*week|per\s*week|\/wk|\/week)\b/.test(lower)) return 'weekly';
  if (/\b(monthly|every\s*month|each\s*month|per\s*month|\/mo|\/month|subscription|plan|autopay|auto-pay)\b/.test(lower)) {
    return 'monthly';
  }
  if (/\b(recurring|repeat(?:ing)?|regular)\b/.test(lower)) return 'monthly';
  return null;
}

export function normalizeMerchantKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\b(at|from|to|for|the|my|a|an|on|in|split|monthly|weekly|daily|recurring|paid|spent|bought)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
