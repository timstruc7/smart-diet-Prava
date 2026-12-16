import type { Allergen, AllergenHit, Product } from './types';

interface Def extends Allergen {
  tags: string[];
  words: string[];
}

// EU's 14 declarable allergens + lactose. Words are lowercase stems matched at word start
// in Slovene and English ingredient lists.
export const ALLERGENS: Def[] = [
  { id: 'milk', label: 'Mleko', tags: ['en:milk'], words: ['mlek', 'mleč', 'milk', 'smetan', 'cream', 'maslo', 'masla', 'butter', 'sir$', 'sira$', 'siru$', 'sirom$', 'sirni', 'cheese', 'sirotk', 'whey', 'kazein', 'casein', 'jogurt', 'yogurt', 'yoghurt', 'laktoz', 'lactose', 'skuta', 'kefir'] },
  { id: 'lactose', label: 'Laktoza', tags: ['en:milk'], words: ['laktoz', 'lactose', 'mlek', 'mleč', 'milk', 'sirotk', 'whey', 'smetan', 'cream'] },
  { id: 'gluten', label: 'Gluten', tags: ['en:gluten'], words: ['gluten', 'pšenic', 'pšenič', 'wheat', 'ječmen', 'barley', 'rž', 'rye', 'oves', 'ovs', 'oat', 'pira', 'pirin', 'spelt', 'kamut', 'semolin', 'zdrob'] },
  { id: 'eggs', label: 'Jajca', tags: ['en:eggs'], words: ['jajc', 'jajč', 'egg', 'albumin'] },
  { id: 'peanuts', label: 'Arašidi', tags: ['en:peanuts'], words: ['arašid', 'peanut', 'kikiriki'] },
  { id: 'nuts', label: 'Oreščki', tags: ['en:nuts'], words: ['lešnik', 'hazelnut', 'mandelj', 'almond', 'oreh', 'walnut', 'indijsk', 'cashew', 'pistacij', 'pistachio', 'pekan', 'pecan', 'makadamij', 'macadamia', 'brazilsk'] },
  { id: 'soy', label: 'Soja', tags: ['en:soybeans'], words: ['soj', 'soy', 'soya'] },
  { id: 'fish', label: 'Ribe', tags: ['en:fish'], words: ['riba$', 'ribe$', 'ribi$', 'ribo$', 'rib$', 'ribj', 'fish', 'tuna', 'tun$', 'tunin', 'losos', 'salmon', 'sardel', 'sardin', 'inćun', 'brancin', 'polenovk'] },
  { id: 'crustaceans', label: 'Raki', tags: ['en:crustaceans'], words: ['rak$', 'raki$', 'rakov', 'kozic', 'shrimp', 'prawn', 'crab', 'jastog', 'lobster', 'škamp'] },
  { id: 'molluscs', label: 'Mehkužci', tags: ['en:molluscs'], words: ['školjk', 'mussel', 'oyster', 'ostrig', 'lignj', 'squid', 'hobotnic', 'octopus', 'sipa', 'sipe', 'polž'] },
  { id: 'celery', label: 'Zelena', tags: ['en:celery'], words: ['zelena', 'zelene', 'celery', 'celer'] },
  { id: 'mustard', label: 'Gorčica', tags: ['en:mustard'], words: ['gorčic', 'mustard', 'senf'] },
  { id: 'sesame', label: 'Sezam', tags: ['en:sesame-seeds'], words: ['sezam', 'sesame', 'tahin'] },
  { id: 'sulphites', label: 'Sulfiti', tags: ['en:sulphur-dioxide-and-sulphites'], words: ['sulfit', 'sulphite', 'sulfite', 'žveplov', 'sulphur dioxide', 'e220', 'e221', 'e222', 'e223', 'e224', 'e226', 'e227', 'e228'] },
  { id: 'lupin', label: 'Volčji bob', tags: ['en:lupin'], words: ['volčji bob', 'volčjega boba', 'lupin'] },
];

const L = 'a-zA-ZčšžćđČŠŽĆĐäöüßéèàáíóú';
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A trailing "$" means the word must also end there (so "sir$" = cheese, not "sirup").
export const wordRe = (w: string, g = '') => {
  const whole = w.endsWith('$');
  const body = esc(whole ? w.slice(0, -1) : w);
  return new RegExp(`(^|[^${L}])(${body}${whole ? `)(?![${L}])` : ')'}`, 'i' + g);
};

// Translations for allergens people often add themselves, so "Čokolada" also matches "chocolate", "kakav", "cocoa" ...
const SYN: [RegExp, string[]][] = [
  [/^čokolad|^cokolad/, ['čokolad', 'cokolad', 'chocolat', 'schokolad', 'cioccolat', 'kakav', 'kakao', 'cocoa', 'cacao']],
  [/^kakav|^kakao/, ['kakav', 'kakao', 'cocoa', 'cacao', 'čokolad', 'chocolat']],
  [/^jagod/, ['jagod', 'strawberr', 'erdbeer', 'fraise']],
  [/^kivi/, ['kivi', 'kiwi']],
  [/^banan/, ['banan']],
  [/^paradižnik|^paradiznik/, ['paradižnik', 'paradiznik', 'tomat']],
  [/^med$|^medu/, ['med$', 'medu$', 'medom$', 'honey', 'honig', 'miel']],
  [/^koruz/, ['koruz', 'corn', 'maize', 'mais']],
  [/^kokos/, ['kokos', 'coconut', 'coco']],
  [/^cimet/, ['cimet', 'cinnamon', 'zimt']],
  [/^vanilij/, ['vanilij', 'vanill', 'vanilla']],
  [/^kav[ae]$/, ['kava', 'kave', 'coffee', 'kaffee', 'café', 'cafe']],
  [/^svinin|^svinjin/, ['svinin', 'svinjin', 'svinjsk', 'pork', 'schwein']],
  [/^želatin|^zelatin/, ['želatin', 'zelatin', 'gelatin']],
  [/^palm/, ['palm']],
  [/^sladkor/, ['sladkor', 'sugar', 'zucker', 'sucre', 'glukoz', 'glucose', 'fruktoz', 'fructose', 'saharoz', 'sucrose']],
  [/^alkohol/, ['alkohol', 'alcohol', 'rum', 'liker', 'liqueur', 'vino', 'wine']],
];

function wordsFor(a: Allergen): string[] {
  const def = ALLERGENS.find((d) => d.id === a.id);
  if (def) return def.words;
  const w = a.label.trim().toLowerCase();
  if (!w) return [];
  const syn = SYN.find(([re]) => re.test(w));
  // Without a known translation, also match other word endings (čokolada / čokoladni / čokolado).
  return syn ? syn[1] : [w.length > 4 ? w.replace(/[aeiou]$/, '') : w];
}


export function findAllergens(p: Product, mine: Allergen[]): AllergenHit[] {
  const text = p.ingredients.toLowerCase().replace(/_/g, '');
  const about = `${p.name} ${p.categories}`.toLowerCase(); // e.g. Milka ... Chocolates
  const hits: AllergenHit[] = [];
  for (const a of mine) {
    const def = ALLERGENS.find((d) => d.id === a.id);
    const custom = a.label.trim().toLowerCase();
    const tagMatch = (tags: string[]) =>
      def ? def.tags.some((t) => tags.includes(t)) : tags.some((t) => t.toLowerCase().includes(custom));
    const inText = wordsFor(a).some((w) => wordRe(w).test(text) || (!def && wordRe(w).test(about)));
    if (tagMatch(p.allergenTags) || inText) hits.push({ label: a.label, kind: 'contains' });
    else if (tagMatch(p.traceTags)) hits.push({ label: a.label, kind: 'traces' });
  }
  return hits;
}

// Words to highlight in the ingredient list for the user's allergens.
export function highlightWords(mine: Allergen[]): string[] {
  return mine.flatMap(wordsFor);
}

// Readable label for an Open Food Facts allergen tag (e.g. "en:milk").
export function tagLabel(tag: string): string {
  const d = ALLERGENS.find((x) => x.tags.includes(tag) && x.id !== 'lactose');
  if (d) return d.label;
  const s = tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Allergen named on a label ("mleko", "lešniki") -> Open Food Facts tag, so warnings work the same way.
export function nameToTag(name: string): string {
  const s = name.toLowerCase().trim();
  const d = ALLERGENS.find((x) => x.id !== 'lactose' && (x.label.toLowerCase() === s || x.words.some((w) => wordRe(w).test(s))));
  return d ? d.tags[0] : 'sl:' + s.replace(/\s+/g, '-');
}
