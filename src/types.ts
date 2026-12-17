export type Level = 'low' | 'medium' | 'high';

export interface Nutrition {
  kcal?: number;
  fat?: number;
  sat?: number;
  carbs?: number;
  sugar?: number;
  fiber?: number;
  protein?: number;
  salt?: number;
}

export interface Product {
  code: string;
  name: string;
  brand: string;
  quantity: string;
  image?: string;
  nutr: Nutrition;
  serving?: string;
  ingredients: string;
  allergenTags: string[];
  traceTags: string[];
  additives: string[];
  nutriscore?: string;
  nova?: number;
  isDrink: boolean;
  categories: string;
  categoryTags?: string[]; // Open Food Facts category tags, most general first
  notes?: string[]; // legacy, no longer shown
  suspect?: Nutrition; // database values that looked wrong and were left out (passed to AI to correct)
  ingredientsSl?: string; // ingredients translated to Slovene by AI
  userEdited?: boolean; // corrected by hand by a user (AI must not overwrite)
  nutrByAi?: boolean; // nutrition values corrected / completed by AI
  fromLabel?: boolean; // filled in from a photo of the label
  source?: string; // where the data came from, shown under the product
}

export type Verdict = 'healthy' | 'moderate' | 'unhealthy';

export interface Analysis {
  score: number; // 0–100
  verdict: Verdict;
  pros: string[];
  cons: string[];
  levels: Partial<Record<'fat' | 'sat' | 'sugar' | 'salt', Level>>;
}

export interface AiResult {
  verdict: Verdict;
  score: number;
  summary: string;
  pros: string[];
  cons: string[];
  tip: string;
  nutr?: { [K in keyof Nutrition]?: number | null };
  nutrFixed?: boolean;
  ingredientsSl?: string;
  myAllergens?: string[];
}

export interface Allergen {
  id: string;
  label: string;
  custom?: boolean;
}

export interface AllergenHit {
  label: string;
  kind: 'contains' | 'traces';
}

export interface ScanRecord {
  product: Product;
  analysis: Analysis;
  ai?: AiResult;
  at: number;
}

export interface User {
  name: string;
  email: string;
  id?: string; // Supabase user id when accounts are shared online
}
