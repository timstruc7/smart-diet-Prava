import { getShared } from './cloud';
import type { AiResult, Nutrition, Product } from './types';

// Open Food Facts – free, open product database (3M+ products, strong EU / Slovenian coverage).
const BASE = 'https://world.openfoodfacts.org';
const FIELDS = [
  'code', 'product_name', 'product_name_sl', 'product_name_en', 'generic_name', 'brands', 'quantity',
  'image_front_url', 'image_url', 'nutriments', 'serving_size', 'ingredients_text', 'ingredients_text_sl',
  'ingredients_text_en', 'allergens_tags', 'traces_tags', 'additives_tags', 'nutriscore_grade', 'nova_group',
  'categories_tags', 'categories',
].join(',');
const HEADERS = { 'User-Agent': 'SmartDiet/1.0 (mobile app)', Accept: 'application/json' };

const num = (v: unknown) => {
  const n = typeof v === 'string' ? parseFloat(v) : (v as number);
  return typeof n === 'number' && isFinite(n) ? n : undefined;
};

const SALTY = /salt|sol\b|soli|spice|seasoning|condiment|bouillon|broth|stock|soy|miso|anchov|fish-sauce|začimb|jušn/i;

// Open Food Facts is edited by volunteers; drop values that cannot be right (e.g. 22 g salt in a yoghurt).
export function sanitize(p: Product): Product {
  const nu = { ...p.nutr };
  const suspect: Nutrition = {};
  const drop = (k: keyof Nutrition) => { suspect[k] = nu[k]; nu[k] = undefined; };
  (['fat', 'carbs', 'protein', 'sugar', 'sat', 'fiber'] as const).forEach((k) => { if (nu[k] !== undefined && nu[k]! > 100) drop(k); });
  if (nu.sugar !== undefined && nu.carbs !== undefined && nu.sugar > nu.carbs + 0.5) drop('sugar');
  if (nu.sat !== undefined && nu.fat !== undefined && nu.sat > nu.fat + 0.5) drop('sat');
  if (nu.salt !== undefined && (nu.salt > 100 || (nu.salt > 8 && !SALTY.test(`${p.name} ${p.categories}`)))) drop('salt');
  const has = Object.keys(suspect).length > 0;
  return { ...p, nutr: nu, notes: undefined, suspect: has ? { ...(p.suspect ?? {}), ...suspect } : p.suspect };
}

// Apply what the AI corrected: fixed nutrition values and the Slovene ingredient list.
export function applyAi(p: Product, ai: AiResult): Product {
  let out = p;
  if (ai.nutr && !p.userEdited) {
    const nu: Nutrition = { ...p.nutr };
    let changed = false;
    (Object.keys(ai.nutr) as (keyof Nutrition)[]).forEach((k) => {
      const v = ai.nutr![k];
      if (typeof v !== 'number') return;
      if (nu[k] === undefined || (ai.nutrFixed && Math.abs(nu[k]! - v) > 0.05)) { nu[k] = k === 'kcal' ? Math.round(v) : v; changed = true; }
    });
    if (changed) out = { ...out, nutr: nu, nutrByAi: true };
  }
  if (ai.ingredientsSl && ai.ingredientsSl !== p.ingredients && !(p.userEdited && /[čšž]/i.test(p.ingredients))) out = { ...out, ingredientsSl: ai.ingredientsSl };
  return out;
}

export function toProduct(p: any): Product {
  return sanitize(rawProduct(p));
}

function rawProduct(p: any): Product {
  return { ...rawOff(p), source: 'Open Food Facts' };
}

function rawOff(p: any): Product {
  const n = p.nutriments || {};
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? num(n['energy_100g'])! / 4.184 : undefined);
  const cats: string[] = p.categories_tags || [];
  return {
    code: String(p.code || ''),
    name: p.product_name_sl || p.product_name || p.product_name_en || p.generic_name || 'Neznan izdelek',
    brand: (p.brands || '').split(',')[0].trim(),
    quantity: p.quantity || '',
    image: p.image_front_url || p.image_url || undefined,
    nutr: {
      kcal: kcal !== undefined ? Math.round(kcal) : undefined,
      fat: num(n['fat_100g']),
      sat: num(n['saturated-fat_100g']),
      carbs: num(n['carbohydrates_100g']),
      sugar: num(n['sugars_100g']),
      fiber: num(n['fiber_100g']),
      protein: num(n['proteins_100g']),
      salt: num(n['salt_100g']) ?? (num(n['sodium_100g']) !== undefined ? num(n['sodium_100g'])! * 2.5 : undefined),
    },
    serving: p.serving_size || undefined,
    ingredients: (p.ingredients_text_sl || p.ingredients_text || p.ingredients_text_en || '').trim(),
    allergenTags: p.allergens_tags || [],
    traceTags: p.traces_tags || [],
    additives: (p.additives_tags || []).map((a: string) => a.replace(/^en:/, '').toUpperCase()),
    nutriscore: ['a', 'b', 'c', 'd', 'e'].includes(p.nutriscore_grade) ? p.nutriscore_grade : undefined,
    nova: num(p.nova_group),
    isDrink: cats.some((c) => /beverage|drink|water|juice|sodas/.test(c)),
    categories: p.categories || '',
    categoryTags: cats,
  };
}

// ---------- barcode normalisation ----------
function upcEtoA(e: string): string | null {
  // e: 8 digits (number system + 6 + check) or 6 digits
  const d = e.length === 8 ? e.slice(1, 7) : e.length === 6 ? e : null;
  if (!d) return null;
  const ns = e.length === 8 ? e[0] : '0';
  const chk = e.length === 8 ? e[7] : '';
  const [a, b, c, x, y, z] = d.split('');
  let m: string;
  if ('012'.includes(z)) m = `${a}${b}${z}0000${c}${x}${y}`;
  else if (z === '3') m = `${a}${b}${c}00000${x}${y}`;
  else if (z === '4') m = `${a}${b}${c}${x}00000${y}`;
  else m = `${a}${b}${c}${x}${y}0000${z}`;
  const body = ns + m;
  return body + (chk || checkDigit(body));
}

function checkDigit(body: string): string {
  let sum = 0;
  body.split('').reverse().forEach((ch, i) => (sum += +ch * (i % 2 === 0 ? 3 : 1)));
  return String((10 - (sum % 10)) % 10);
}

// Every plausible GTIN spelling of what the camera read, most likely first.
export function barcodeVariants(raw: string, type = ''): string[] {
  let s = raw.trim();
  // GS1 Digital Link QR codes: https://id.example.com/01/04012345678901/...
  const dl = s.match(/\/01\/(\d{8,14})/);
  if (dl) s = dl[1];
  // GS1 element strings: (01)04012345678901 or ]C101...
  const ai = s.replace(/^\]C1|^\]e0|^\]d2/, '').match(/^\(?01\)?(\d{14})/);
  if (ai) s = ai[1];
  const d = s.replace(/\D/g, '');
  if (!d) return [];
  const out = new Set<string>([d]);
  const strip = d.replace(/^0+/, '');
  if (d.length === 14) {
    out.add(d.slice(1));
    // packaging indicator ≠ 0: rebuild the consumer-unit EAN-13
    const body12 = d.slice(1, 13);
    out.add(body12 + checkDigit(body12));
  }
  if (d.length === 12) out.add('0' + d);
  if (d.length === 13 && d.startsWith('0')) out.add(d.slice(1));
  if ((d.length === 8 && /upc_?e/i.test(type)) || d.length === 6 || (d.length === 8 && /^[01]/.test(d))) {
    const a = upcEtoA(d);
    if (a) {
      out.add(a);
      out.add('0' + a);
    }
  }
  if (strip.length >= 8 && strip.length < 13) out.add(strip.padStart(13, '0'));
  if (strip) out.add(strip);
  return [...out].filter((x) => x.length >= 6);
}

async function getJSON(url: string, ms = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { headers: HEADERS, signal: ctrl.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function fetchProduct(raw: string, type = ''): Promise<Product | null> {
  const variants = barcodeVariants(raw, type);
  // Our own shared database first: products users completed from a label photo.
  const own = await getShared(variants).catch(() => null);
  if (own) return own;
  let lastErr: unknown = null;
  for (const v of variants) {
    try {
      const j = await getJSON(`${BASE}/api/v2/product/${encodeURIComponent(v)}.json?fields=${FIELDS}`);
      if (j && j.status === 1 && j.product) return toProduct({ ...j.product, code: j.product.code || v });
    } catch (e) {
      lastErr = e;
    }
  }
  // Not in Open Food Facts: try other free databases.
  for (const v of variants.slice(0, 3)) {
    const other = (await fromUsda(v).catch(() => null)) ?? (await fromUpcItemDb(v).catch(() => null));
    if (other) return other;
  }
  if (lastErr) throw new Error('Ni povezave z bazo izdelkov. Preveri internet in poskusi znova.');
  return null;
}

const blank = (code: string): Product => ({
  code, name: 'Neznan izdelek', brand: '', quantity: '', nutr: {}, ingredients: '',
  allergenTags: [], traceTags: [], additives: [], isDrink: false, categories: '',
});

// USDA FoodData Central (free, US government): branded foods incl. many imported European products, with nutrition.
const USDA_KEY = 'DEMO_KEY';
async function fromUsda(code: string): Promise<Product | null> {
  const j = await getJSON(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${USDA_KEY}&dataType=Branded&pageSize=5&query=${encodeURIComponent(code)}`, 8000);
  const strip = (x: string) => String(x || '').replace(/^0+/, '');
  const f = (j?.foods || []).find((x: any) => strip(x.gtinUpc) === strip(code));
  if (!f) return null;
  const nv = (id: number) => num((f.foodNutrients || []).find((n: any) => n.nutrientId === id)?.value);
  const sodium = nv(1093); // mg
  const title = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  const p: Product = {
    ...blank(code),
    name: title(f.description || 'Neznan izdelek'),
    brand: title(f.brandName || f.brandOwner || ''),
    quantity: f.packageWeight || '',
    ingredients: (f.ingredients || '').trim(),
    categories: f.foodCategory || '',
    isDrink: /beverage|drink|juice|water|soda/i.test(f.foodCategory || ''),
    nutr: {
      kcal: nv(1008) !== undefined ? Math.round(nv(1008)!) : undefined,
      fat: nv(1004), sat: nv(1258), carbs: nv(1005), sugar: nv(2000), fiber: nv(1079), protein: nv(1003),
      salt: sodium !== undefined ? Math.round((sodium / 1000) * 2.5 * 100) / 100 : undefined,
    },
    source: 'USDA FoodData Central',
  };
  return sanitize(p);
}

// UPCitemdb (free trial, no key): name, brand and photo for many products, but no nutrition.
async function fromUpcItemDb(code: string): Promise<Product | null> {
  const j = await getJSON(`https://api.upcitemdb.com/prod/trial/lookup?upc=${encodeURIComponent(code)}`, 8000);
  const it = j?.items?.[0];
  if (!it?.title) return null;
  return {
    ...blank(code),
    name: it.title,
    brand: it.brand || '',
    quantity: it.size || '',
    image: (it.images || []).find((u: string) => /^https:/.test(u)),
    categories: it.category || '',
    source: 'UPCitemdb',
  };
}

export async function searchProducts(q: string): Promise<Product[]> {
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&fields=${FIELDS}`;
  const j = await getJSON(url, 15000);
  return ((j && j.products) || []).filter((p: any) => p.code).map(toProduct);
}

// ---------- healthier alternatives ----------
const altCache = new Map<string, Product[]>();
const GRADE = { a: 5, b: 4, c: 3, d: 2, e: 1 } as Record<string, number>;

// Similar products (same, most specific category) that are clearly healthier, popular ones first.
export async function findAlternatives(p: Product, score: (x: Product) => number): Promise<Product[]> {
  const hit = altCache.get(p.code);
  if (hit) return hit;
  const tags = (p.categoryTags ?? []).filter((t) => t.startsWith('en:'));
  const mine = score(p);
  const myGrade = GRADE[p.nutriscore ?? ''] ?? 0;
  const seen = new Set([p.code]);
  const out: { p: Product; s: number }[] = [];
  // Most specific category first; fall back to broader ones if it has too few products.
  for (const tag of tags.slice(-3).reverse()) {
    for (const country of ['&countries_tags=en:slovenia', '']) {
      const url = `${BASE}/api/v2/search?categories_tags=${encodeURIComponent(tag)}${country}&sort_by=unique_scans_n&page_size=40&fields=${FIELDS}`;
      const j = await getJSON(url, 15000).catch(() => null);
      for (const raw of j?.products ?? []) {
        if (!raw.code || seen.has(String(raw.code))) continue;
        const x = toProduct(raw);
        if (x.name === 'Neznan izdelek' || x.nutr.kcal === undefined) continue;
        seen.add(x.code);
        const s = score(x);
        const g = GRADE[x.nutriscore ?? ''] ?? 0;
        if (s >= mine + 12 || (g && myGrade && g > myGrade && s > mine)) out.push({ p: x, s });
      }
      if (out.length >= 5) break;
    }
    if (out.length >= 5) break;
  }
  const res = out.sort((a, b) => b.s - a.s).slice(0, 6).map((o) => o.p);
  altCache.set(p.code, res);
  return res;
}
