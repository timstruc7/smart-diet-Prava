import type { Analysis, Level, Product, Verdict } from './types';

// UK FSA / EU front-of-pack thresholds per 100 g (food) or 100 ml (drinks).
const T = {
  food: { fat: [3, 17.5], sat: [1.5, 5], sugar: [5, 22.5], salt: [0.3, 1.5] },
  drink: { fat: [1.5, 8.75], sat: [0.75, 2.5], sugar: [2.5, 11.25], salt: [0.3, 0.75] },
} as const;

type Key = 'fat' | 'sat' | 'sugar' | 'salt';
const NAME: Record<Key, string> = { fat: 'maščob', sat: 'nasičenih maščob', sugar: 'sladkorja', salt: 'soli' };

export function level(p: Product, k: Key): Level | undefined {
  const v = p.nutr[k];
  if (v === undefined) return undefined;
  const [lo, hi] = (p.isDrink ? T.drink : T.food)[k];
  return v <= lo ? 'low' : v > hi ? 'high' : 'medium';
}

export const verdictOf = (score: number): Verdict => (score >= 65 ? 'healthy' : score >= 40 ? 'moderate' : 'unhealthy');

export const VERDICT = {
  healthy: { label: 'Zdravo', long: 'Dobra izbira' },
  moderate: { label: 'Zmerno', long: 'Uživaj zmerno' },
  unhealthy: { label: 'Nezdravo', long: 'Ni priporočljivo' },
} as const;

const fmt = (n: number) => (n < 10 ? n.toFixed(1) : Math.round(n)).toString().replace('.', ',');

export function analyse(p: Product): Analysis {
  const pros: string[] = [];
  const cons: string[] = [];
  const levels: Analysis['levels'] = {};
  const n = p.nutr;
  const unit = p.isDrink ? '100 ml' : '100 g';
  let s = 70;
  const has = Object.values(n).some((v) => v !== undefined);

  const penalty: Record<Key, number> = { fat: 8, sat: 14, sugar: 15, salt: 12 };
  (['sugar', 'sat', 'salt', 'fat'] as Key[]).forEach((k) => {
    const l = level(p, k);
    if (!l) return;
    levels[k] = l;
    const v = fmt(n[k]!);
    if (l === 'high') {
      s -= penalty[k];
      cons.push(`Visoka vsebnost ${NAME[k]} (${v} g / ${unit})`);
    } else if (l === 'low') {
      s += 5;
      pros.push(`Nizka vsebnost ${NAME[k]} (${v} g / ${unit})`);
    }
  });

  if (n.protein !== undefined) {
    if (n.protein >= 10) { s += 8; pros.push(`Veliko beljakovin (${fmt(n.protein)} g / ${unit})`); }
    else if (n.protein >= 5 && !p.isDrink) { s += 3; pros.push(`Vir beljakovin (${fmt(n.protein)} g / ${unit})`); }
  }
  if (n.fiber !== undefined) {
    if (n.fiber >= 6) { s += 8; pros.push(`Veliko vlaknin (${fmt(n.fiber)} g / ${unit})`); }
    else if (n.fiber >= 3) { s += 4; pros.push(`Vir vlaknin (${fmt(n.fiber)} g / ${unit})`); }
  }
  if (n.kcal !== undefined) {
    if (!p.isDrink && n.kcal > 450) { s -= 6; cons.push(`Zelo kalorično (${n.kcal} kcal / ${unit})`); }
    else if ((p.isDrink && n.kcal <= 20) || (!p.isDrink && n.kcal <= 100)) { s += 4; pros.push(`Malo kalorij (${n.kcal} kcal / ${unit})`); }
  }
  if (p.nova === 4) { s -= 8; cons.push('Ultra predelano živilo (NOVA 4)'); }
  else if (p.nova === 1) { s += 5; pros.push('Nepredelano ali minimalno predelano živilo'); }
  if (p.additives.length >= 4) { s -= 5; cons.push(`Veliko aditivov (${p.additives.length})`); }
  else if (p.ingredients && p.additives.length === 0) pros.push('Brez dodanih aditivov');

  const ns: Record<string, number> = { a: 92, b: 75, c: 55, d: 35, e: 18 };
  if (p.nutriscore) s = has ? 0.55 * s + 0.45 * ns[p.nutriscore] : ns[p.nutriscore];
  else if (!has) s = 50;
  if (!has) cons.push('Ni podatkov o hranilni vrednosti');

  const score = Math.max(3, Math.min(98, Math.round(s)));
  return { score, verdict: verdictOf(score), pros, cons, levels };
}
