import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { sb } from './cloud';
import type { AiResult, Allergen, Product } from './types';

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
    sestavine: p.ingredients.slice(0, 2500) || 'ni podatka',
    alergeni_na_deklaraciji: p.allergenTags,
    sledi: p.traceTags,
    aditivi: p.additives,
    nutriscore: p.nutriscore ?? 'ni podatka',
    nova: p.nova ?? 'ni podatka',
    alergeni_uporabnika: mine.map((a) => a.label),
  };

  const { data, error } = await sb().functions.invoke<AiResult>('ai-analyse', { body: { facts } });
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
