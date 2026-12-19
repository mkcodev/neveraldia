import { z } from 'zod';

import type { Category, Unit } from '@/db/enums';

/** Identifies the app to OpenFoodFacts, as their API terms require. */
export const USER_AGENT = 'Neveraldia/0.1 (maikcode@protonmail.com)';
const BASE_URL = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS =
  'code,product_name,product_name_es,brands,categories_tags,product_quantity,product_quantity_unit';
/** OpenFoodFacts allows 15 product reads/min/IP: keep requests at least 5 s apart. */
export const MIN_REQUEST_GAP_MS = 5000;
const TIMEOUT_MS = 8000;

const responseSchema = z.object({
  status: z.number(),
  product: z
    .object({
      code: z.string().optional(),
      product_name: z.string().optional(),
      product_name_es: z.string().optional(),
      brands: z.string().optional(),
      categories_tags: z.array(z.string()).optional(),
      product_quantity: z.union([z.number(), z.string()]).optional(),
      product_quantity_unit: z.string().optional(),
    })
    .optional(),
});

export type OffProduct = {
  barcode: string;
  name: string;
  brand: string | null;
  category: Category;
  quantity: number | null;
  unit: Unit | null;
};

export type OffResult =
  | { kind: 'found'; product: OffProduct }
  | { kind: 'not_found' }
  | { kind: 'error'; reason: 'network' | 'rate_limit' | 'invalid' };

/** First matching keyword wins, so more specific entries come first. */
const CATEGORY_RULES: [RegExp, Category][] = [
  [/frozen|congel/, 'frozen'],
  [/yogurt|yoghurt|milk|cheese|dairy|butter|cream|lact|queso|leche/, 'dairy'],
  [/eggs|huevo/, 'eggs'],
  [/meat|sausage|ham|poultry|chicken|beef|pork|charcuter|carne/, 'meat'],
  [/fish|seafood|tuna|salmon|pescado/, 'fish'],
  [/canned|conserve|preserved/, 'canned'],
  [/legume|lentil|chickpea|bean/, 'legumes'],
  [/pasta|rice|noodle|arroz/, 'pasta_rice'],
  [/cereal|flour|oat/, 'grains'],
  [/bread|bakery|pastr|biscuit|cake|pan-/, 'bakery'],
  [/sauce|ketchup|mayonnaise|dressing|salsa/, 'sauces'],
  [/oil|spice|herb|salt|vinegar|condiment/, 'oils_spices'],
  [/beverage|drink|water|juice|soda|beer|wine|coffee|tea|bebida/, 'drinks'],
  [/vegetable|salad|verdura/, 'vegetables'],
  [/fruit|fruta/, 'fruit'],
  [/snack|chocolate|candy|confection|sweet|spread|dessert/, 'snacks_sweets'],
  [/meal|pizza|ready|prepared/, 'ready_meals'],
];

export function mapCategory(tags: readonly string[] | undefined): Category {
  const joined = (tags ?? []).join(' ').toLowerCase();
  for (const [re, category] of CATEGORY_RULES) if (re.test(joined)) return category;
  return 'other';
}

const UNIT_MAP: Record<string, Unit> = { g: 'g', kg: 'kg', ml: 'ml', l: 'l', cl: 'ml' };

/** Converts OFF's package quantity to one of our units (cl becomes ml); null when unusable. */
export function mapQuantity(
  quantity: number | string | undefined,
  unit: string | undefined,
): { quantity: number; unit: Unit } | null {
  const q = typeof quantity === 'string' ? Number(quantity) : quantity;
  const u = unit?.trim().toLowerCase();
  if (q === undefined || !Number.isFinite(q) || q <= 0 || !u || !(u in UNIT_MAP)) return null;
  return u === 'cl' ? { quantity: q * 10, unit: 'ml' } : { quantity: q, unit: UNIT_MAP[u] };
}

/** Maps a raw OFF response to our product. Anything unexpected is `invalid`, never a throw. */
export function parseOffResponse(raw: unknown, barcode: string): OffResult {
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success) return { kind: 'error', reason: 'invalid' };
  const { status, product } = parsed.data;
  if (status !== 1 || !product) return { kind: 'not_found' };
  const name = (product.product_name_es || product.product_name || '').trim();
  if (!name) return { kind: 'not_found' };
  const qty = mapQuantity(product.product_quantity, product.product_quantity_unit);
  const brand = product.brands?.split(',')[0]?.trim() || null;
  return {
    kind: 'found',
    product: {
      barcode,
      name,
      brand,
      category: mapCategory(product.categories_tags),
      quantity: qty?.quantity ?? null,
      unit: qty?.unit ?? null,
    },
  };
}

/** EAN-8, UPC-A (12), EAN-13 and ITF-14 with a valid GS1 check digit. */
export function isValidBarcode(code: string): boolean {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop() as number;
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

let lastRequestAt = 0;

/** Looks a barcode up on OpenFoodFacts: one request per call, spaced to respect their limit. */
export async function fetchOffProduct(
  barcode: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<OffResult> {
  if (!isValidBarcode(barcode)) return { kind: 'error', reason: 'invalid' };
  if (now() - lastRequestAt < MIN_REQUEST_GAP_MS) return { kind: 'error', reason: 'rate_limit' };
  lastRequestAt = now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(`${BASE_URL}/${barcode}.json?fields=${FIELDS}`, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.status === 429) return { kind: 'error', reason: 'rate_limit' };
    if (res.status === 404) return { kind: 'not_found' };
    if (!res.ok) return { kind: 'error', reason: 'network' };
    return parseOffResponse(await res.json(), barcode);
  } catch {
    return { kind: 'error', reason: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

/** Test helper: forget the last request time. */
export function resetRateLimit() {
  lastRequestAt = 0;
}
