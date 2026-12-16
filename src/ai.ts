import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { sb } from './cloud';
import { nameToTag } from './allergens';
import { sanitize } from './off';
import type { AiResult, Allergen, Nutrition, Product } from './types';

// AI analiza teče na strežniku (Supabase Edge Function "ai-analyse", Google Gemini),
// zato uporabniku ni treba vpisovati nobenega ključa.
export async function aiAnalyse(p: Product, mine: Allergen[]): Promise<AiResult> {
  const facts = {
    ime: p.name,
    znamka: p.brand,
    kolicina: p.quantity,
    kategorije: p.categories.slice(0, 200),
    pijaca: p.isDrink,
    na_100: p.nutr,
    porcija: p.serving ?? 'ni podatka',
    sumljive_vrednosti: p.suspect ?? {},
    sestavine: p.ingredients.slice(0, 2500) || 'ni podatka',
    alergeni_na_deklaraciji: p.allergenTags,
    sledi: p.traceTags,
    aditivi: p.additives,
    nutriscore: p.nutriscore ?? 'ni podatka',
    nova: p.nova ?? 'ni podatka',
    alergeni_uporabnika: mine.map((a) => a.label),
  };

  return call<AiResult>({ facts });
}

async function call<T>(body: object): Promise<T> {
  const { data, error } = await sb().functions.invoke<T>('ai-analyse', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const msg = await (error.context as Response).json().then((j) => j?.error).catch(() => null);
      throw new Error(msg || 'AI analiza ni uspela.');
    }
    if (error instanceof FunctionsFetchError) throw new Error('Ni povezave z AI storitvijo.');
    throw error;
  }
  if (!data) throw new Error('AI analiza ni uspela.');
  return data;
}

export function aiErrorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'AI analiza ni uspela.';
}

interface Label {
  name: string; brand: string; quantity: string; ingredients: string;
  allergens: string[]; traces: string[]; nutr: Nutrition;
}

// Photo of the package label -> what is printed on it (read by AI on the server).
export type { Label };
export async function readLabel(jpegBase64: string): Promise<Label> {
  const l = await call<Label>({ image: jpegBase64, mime: 'image/jpeg' });
  return { ...l, nutr: l.nutr ?? {}, allergens: l.allergens ?? [], traces: l.traces ?? [] };
}

// Fill the gaps in a product with what was read from the label. The label wins over values the database got wrong.
// Did the photo give us anything beyond the name? (Used to ask for a photo of the back.)
export function labelHasData(l: Label): boolean {
  return !!l.ingredients || Object.values(l.nutr ?? {}).some((v) => typeof v === 'number');
}

export function mergeLabel(p: Product, l: Label): Product {
  const nutr: Nutrition = { ...p.nutr };
  (Object.keys(l.nutr) as (keyof Nutrition)[]).forEach((k) => {
    const v = l.nutr[k];
    if (v !== undefined && v !== null) nutr[k] = v;
  });
  const merged: Product = {
    ...p,
    name: p.name && p.name !== 'Neznan izdelek' ? p.name : l.name || 'Neznan izdelek',
    brand: p.brand || l.brand,
    quantity: p.quantity || l.quantity,
    ingredients: l.ingredients || p.ingredients,
    allergenTags: p.allergenTags.length ? p.allergenTags : [...new Set(l.allergens.map(nameToTag))],
    traceTags: p.traceTags.length ? p.traceTags : [...new Set(l.traces.map(nameToTag))],
    nutr,
    isDrink: p.isDrink || /\b\d+([.,]\d+)?\s*(ml|cl|dl|l)\b/i.test(l.quantity || p.quantity),
    fromLabel: p.fromLabel || labelHasData(l),
  };
  return sanitize(merged);
}

export function emptyProduct(code: string): Product {
  return {
    code, name: 'Neznan izdelek', brand: '', quantity: '', nutr: {}, ingredients: '',
    allergenTags: [], traceTags: [], additives: [], isDrink: false, categories: '', source: '',
  };
}
