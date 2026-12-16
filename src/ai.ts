import Anthropic from '@anthropic-ai/sdk';
import type { AiResult, Allergen, Product } from './types';

const SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['healthy', 'moderate', 'unhealthy'] },
    score: { type: 'integer', description: '0–100, higher is healthier' },
    summary: { type: 'string', description: '2–3 sentences in Slovene' },
    pros: { type: 'array', items: { type: 'string' }, description: 'Up to 4 short Slovene bullet points' },
    cons: { type: 'array', items: { type: 'string' }, description: 'Up to 4 short Slovene bullet points' },
    tip: { type: 'string', description: 'One practical Slovene tip, e.g. a healthier alternative or portion advice' },
  },
  required: ['verdict', 'score', 'summary', 'pros', 'cons', 'tip'],
  additionalProperties: false,
} as const;

const SYSTEM = `Si klinični dietetik v aplikaciji Smart Diet. Oceni, kako zdravo je živilo, na podlagi deklaracije (hranilne vrednosti na 100 g/ml, sestavine, aditivi, Nutri-Score, NOVA).
Piši v slovenščini, jedrnato in razumljivo za navadnega kupca. Bodi pošten: ne pretiravaj ne v pohvali ne v grajanju.
Upoštevaj vrsto živila (npr. olivno olje ali oreščki so kalorični, a hranljivi). Če podatkov manjka, to omeni in oceni previdno.
Če izdelek vsebuje uporabnikov alergen, to omeni v povzetku in med slabostmi. Ne postavljaj medicinskih diagnoz.`;

export async function aiAnalyse(apiKey: string, p: Product, mine: Allergen[]): Promise<AiResult> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 90_000 });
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

  const res = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 8000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: `Oceni ta izdelek:\n${JSON.stringify(facts, null, 1)}` }],
  });

  if (res.stop_reason === 'refusal') throw new Error('AI analize za ta izdelek ni bilo mogoče pripraviti.');
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
  const j = JSON.parse(text) as AiResult;
  j.score = Math.max(0, Math.min(100, Math.round(j.score)));
  j.pros = j.pros.slice(0, 4);
  j.cons = j.cons.slice(0, 4);
  return j;
}

export function aiErrorMessage(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'API ključ ni veljaven. Preveri ga v profilu.';
  if (e instanceof Anthropic.RateLimitError) return 'Preveč zahtev. Poskusi čez trenutek.';
  if (e instanceof Anthropic.APIConnectionError) return 'Ni povezave z AI storitvijo.';
  if (e instanceof Anthropic.APIError) return `AI napaka (${e.status ?? '—'}).`;
  return e instanceof Error ? e.message : 'AI analiza ni uspela.';
}
