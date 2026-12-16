// Smart Diet – AI analiza izdelka (Supabase Edge Function "ai-analyse").
// Zna tudi prebrati fotografijo deklaracije (body.image).
// Ključ za Google Gemini je shranjen kot skrivnost GEMINI_API_KEY na strežniku,
// zato ga uporabniki aplikacije ne vidijo in ga ne vpisujejo.
import { createClient } from 'npm:@supabase/supabase-js@2';

const DAILY_LIMIT = Number(Deno.env.get('AI_DAILY_LIMIT') ?? '30');
const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-flash-latest';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SYSTEM = `Si klinični dietetik v aplikaciji Smart Diet. Oceni, kako zdravo je živilo, na podlagi deklaracije (hranilne vrednosti na 100 g/ml, sestavine, aditivi, Nutri-Score, NOVA).
Piši v slovenščini, jedrnato in razumljivo za navadnega kupca. Bodi pošten: ne pretiravaj ne v pohvali ne v grajanju.
Upoštevaj vrsto živila (npr. olivno olje ali oreščki so kalorični, a hranljivi). Če podatkov manjka, to omeni in oceni previdno.
Ne postavljaj medicinskih diagnoz.

Podatki prihajajo iz prostovoljne baze in so lahko napačni (npr. vrednosti na porcijo namesto na 100 g, zamenjana polja, sumljive_vrednosti).
- nutr: vrni hranilne vrednosti na 100 g/ml. Pravilne vrednosti iz baze ohrani. Napačne ali manjkajoče popravi s tem, kar zanesljivo veš o tem izdelku ali o enakih izdelkih te vrste (npr. mlečna čokolada z lešniki). Preveri, ali se energija ujema z makrohranili (9·maščobe + 4·ogljikovi hidrati + 4·beljakovine). Če vrednosti ne veš zanesljivo, vrni null.
- nutr_fixed: true, če si katero vrednost spremenil ali dodal.
- ingredients_sl: seznam sestavin v slovenščini. Prevedi sestavine iz baze; če so nesmiselne (npr. besedilo tabele) ali manjkajo, napiši sestavine tega izdelka, če jih zanesljivo poznaš, sicer prazno.
- my_allergens: kateri od alergeni_uporabnika (točno tako zapisani) so v izdelku. Upoštevaj tudi ime, vrsto izdelka in splošno znanje (npr. Milka čokolada vsebuje čokolado, mleko in lešnike).
Če izdelek vsebuje uporabnikov alergen, to omeni v povzetku in med slabostmi.`;

const NUMN = { type: 'NUMBER', nullable: true };
const NUTR_KEYS = ['kcal', 'fat', 'sat', 'carbs', 'sugar', 'fiber', 'protein', 'salt'];
const FIELDS = ['verdict', 'score', 'summary', 'pros', 'cons', 'tip', 'nutr', 'nutr_fixed', 'ingredients_sl', 'my_allergens'];
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: { type: 'STRING', enum: ['healthy', 'moderate', 'unhealthy'] },
    score: { type: 'INTEGER', description: '0–100, višje je bolj zdravo' },
    summary: { type: 'STRING', description: '2–3 stavki' },
    pros: { type: 'ARRAY', items: { type: 'STRING' }, description: 'največ 4 kratke točke' },
    cons: { type: 'ARRAY', items: { type: 'STRING' }, description: 'največ 4 kratke točke' },
    tip: { type: 'STRING', description: 'en praktičen nasvet' },
    nutr: {
      type: 'OBJECT',
      properties: Object.fromEntries(NUTR_KEYS.map((k) => [k, NUMN])),
      required: NUTR_KEYS,
      propertyOrdering: NUTR_KEYS,
    },
    nutr_fixed: { type: 'BOOLEAN' },
    ingredients_sl: { type: 'STRING' },
    my_allergens: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: FIELDS,
  propertyOrdering: FIELDS,
};

const LABEL_SYSTEM = `Na fotografiji je embalaža živila (deklaracija). Natančno prepiši, kar piše na njej. Ničesar ne izmišljuj: če podatka ni ali ni berljiv, ga izpusti.
Hranilne vrednosti vrni na 100 g ali 100 ml (če je na embalaži samo na porcijo, preračunaj na 100 g, če je velikost porcije navedena; sicer izpusti). Sol v gramih; če je navedena samo natrij, sol = natrij × 2,5.
Embalaža ima lahko več jezikov: uporabi slovenski ali angleški del, če ga ni, pa katerega koli. Ime izdelka in znamko poišči kjerkoli na sliki.
Sestavine prepiši v izvirnem jeziku, kot so na embalaži (raje slovensko, če je na voljo). Alergene naštej v slovenščini (npr. gluten, mleko, jajca, oreščki, soja).
found = false, če na sliki ni embalaže živila. Če je na sliki samo sprednja stran, vrni, kar se vidi (ime, znamka, količina), ostalo pusti prazno.`;

const NUM = { type: 'NUMBER', nullable: true };
const LABEL_FIELDS = ['found', 'name', 'brand', 'quantity', 'ingredients', 'allergens', 'traces', 'kcal', 'fat', 'sat', 'carbs', 'sugar', 'fiber', 'protein', 'salt'];
const LABEL_SCHEMA = {
  type: 'OBJECT',
  properties: {
    found: { type: 'BOOLEAN' },
    name: { type: 'STRING', description: 'Ime izdelka, kot piše na embalaži; prazno, če ni vidno' },
    brand: { type: 'STRING', description: 'Znamka; prazno, če ni vidna' },
    quantity: { type: 'STRING', description: 'Neto količina, npr. 330 ml; prazno, če ni vidna' },
    ingredients: { type: 'STRING', description: 'Celoten seznam sestavin; prazno, če ni viden' },
    allergens: { type: 'ARRAY', items: { type: 'STRING' } },
    traces: { type: 'ARRAY', items: { type: 'STRING' } },
    kcal: { ...NUM, description: 'Energija v kcal na 100 g/ml' },
    fat: { ...NUM, description: 'Maščobe g na 100 g/ml' },
    sat: { ...NUM, description: 'Nasičene maščobe g na 100 g/ml' },
    carbs: { ...NUM, description: 'Ogljikovi hidrati g na 100 g/ml' },
    sugar: { ...NUM, description: 'Sladkorji g na 100 g/ml' },
    fiber: { ...NUM, description: 'Vlaknine g na 100 g/ml' },
    protein: { ...NUM, description: 'Beljakovine g na 100 g/ml' },
    salt: { ...NUM, description: 'Sol g na 100 g/ml' },
  },
  required: LABEL_FIELDS,
  propertyOrdering: LABEL_FIELDS,
};

async function gemini(key: string, system: string, parts: unknown[], schema: unknown) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 },
    }),
  });
  if (r.status === 429) return { err: json({ error: 'AI je ta trenutek preobremenjen. Poskusi čez minuto.' }, 503) };
  if (!r.ok) {
    console.error('Gemini', r.status, await r.text());
    return { err: json({ error: `AI napaka (${r.status}).` }, 502) };
  }
  const g = await r.json();
  const out = g?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  try {
    return { data: JSON.parse(out) };
  } catch {
    console.error('Gemini parse', out.slice(0, 500));
    return { err: json({ error: 'AI tega ni uspel prebrati. Poskusi znova.' }, 502) };
  }
}

const n = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : undefined);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Samo POST.' }, 405);

  const key = (Deno.env.get('GEMINI_API_KEY') ?? '').trim();
  if (!key) return json({ error: 'AI analiza na strežniku še ni nastavljena.' }, 500);

  // Samo prijavljeni uporabniki aplikacije.
  const anon = Deno.env.get('SUPABASE_ANON_KEY') || req.headers.get('apikey') || '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, anon, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: 'Za AI analizo se prijavi.' }, 401);

  // Dnevna omejitev na uporabnika (funkcija ai_take v supabase/schema.sql).
  const { data: ok, error: limErr } = await sb.rpc('ai_take', { lim: DAILY_LIMIT });
  if (limErr) return json({ error: 'Napaka strežnika (omejitev).' }, 500);
  if (!ok) return json({ error: `Danes si porabil vseh ${DAILY_LIMIT} AI analiz. Jutri spet.` }, 429);

  let body: any = null;
  try {
    body = await req.json();
  } catch { /* spodaj */ }

  // Način 1: fotografija deklaracije -> podatki o izdelku.
  if (body?.image) {
    const img = String(body.image);
    if (img.length > 6_000_000) return json({ error: 'Slika je prevelika.' }, 413);
    const mime = /^image\/(jpeg|png|webp|heic|heif)$/.test(body.mime) ? body.mime : 'image/jpeg';
    const r = await gemini(key, LABEL_SYSTEM, [
      { inlineData: { mimeType: mime, data: img } },
      { text: 'Preberi deklaracijo tega izdelka.' },
    ], LABEL_SCHEMA);
    if (r.err) return r.err;
    const j = r.data ?? {};
    console.log('label', JSON.stringify(j).slice(0, 800));
    if (!j.found) return json({ error: 'Na fotografiji ni bilo mogoče prebrati deklaracije. Slikaj od bližje in ostro.' }, 422);
    const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const arr = (v: unknown) => (Array.isArray(v) ? v.map(String).map((x) => x.trim()).filter(Boolean).slice(0, 20) : []);
    return json({
      name: str(j.name), brand: str(j.brand), quantity: str(j.quantity), ingredients: str(j.ingredients).slice(0, 4000),
      allergens: arr(j.allergens), traces: arr(j.traces),
      nutr: { kcal: n(j.kcal), fat: n(j.fat), sat: n(j.sat), carbs: n(j.carbs), sugar: n(j.sugar), fiber: n(j.fiber), protein: n(j.protein), salt: n(j.salt) },
    });
  }

  // Način 2: ocena izdelka.
  const facts = body?.facts;
  if (!facts || typeof facts !== 'object') return json({ error: 'Manjkajo podatki o izdelku.' }, 400);
  const text = JSON.stringify(facts, null, 1).slice(0, 8000);

  const r = await gemini(key, SYSTEM, [{ text: `Oceni ta izdelek:\n${text}` }], SCHEMA);
  if (r.err) return r.err;
  const j = r.data ?? {};
  const nu = j.nutr && typeof j.nutr === 'object' ? j.nutr : {};
  const mine: string[] = Array.isArray((facts as any).alergeni_uporabnika) ? (facts as any).alergeni_uporabnika : [];
  return json({
    verdict: ['healthy', 'moderate', 'unhealthy'].includes(j.verdict) ? j.verdict : 'moderate',
    score: Math.max(0, Math.min(100, Math.round(Number(j.score) || 0))),
    summary: String(j.summary ?? ''),
    pros: (Array.isArray(j.pros) ? j.pros : []).slice(0, 4).map(String),
    cons: (Array.isArray(j.cons) ? j.cons : []).slice(0, 4).map(String),
    tip: String(j.tip ?? ''),
    nutr: Object.fromEntries(NUTR_KEYS.map((k) => [k, n(nu[k]) ?? null])),
    nutrFixed: !!j.nutr_fixed,
    ingredientsSl: String(j.ingredients_sl ?? '').trim().slice(0, 4000),
    myAllergens: (Array.isArray(j.my_allergens) ? j.my_allergens.map(String) : []).filter((a: string) => mine.some((m) => m.toLowerCase() === a.toLowerCase())),
  });
});
