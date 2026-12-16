// Smart Diet – AI analiza izdelka (Supabase Edge Function "ai-analyse").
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
Če izdelek vsebuje uporabnikov alergen, to omeni v povzetku in med slabostmi. Ne postavljaj medicinskih diagnoz.
Vrni: verdict (healthy, moderate ali unhealthy), score 0–100 (višje je bolj zdravo), summary (2–3 stavki), pros in cons (vsak največ 4 kratke točke), tip (en praktičen nasvet, npr. bolj zdrava alternativa ali velikost porcije).`;

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: { type: 'STRING', enum: ['healthy', 'moderate', 'unhealthy'] },
    score: { type: 'INTEGER' },
    summary: { type: 'STRING' },
    pros: { type: 'ARRAY', items: { type: 'STRING' } },
    cons: { type: 'ARRAY', items: { type: 'STRING' } },
    tip: { type: 'STRING' },
  },
  required: ['verdict', 'score', 'summary', 'pros', 'cons', 'tip'],
  propertyOrdering: ['verdict', 'score', 'summary', 'pros', 'cons', 'tip'],
};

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

  let facts: unknown;
  try {
    facts = (await req.json())?.facts;
  } catch { /* spodaj */ }
  if (!facts || typeof facts !== 'object') return json({ error: 'Manjkajo podatki o izdelku.' }, 400);
  const text = JSON.stringify(facts, null, 1).slice(0, 8000);

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: `Oceni ta izdelek:\n${text}` }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.3 },
    }),
  });

  if (r.status === 429) return json({ error: 'AI je ta trenutek preobremenjen. Poskusi čez minuto.' }, 503);
  if (!r.ok) {
    console.error('Gemini', r.status, await r.text());
    return json({ error: `AI napaka (${r.status}).` }, 502);
  }

  const g = await r.json();
  const out = g?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  try {
    const j = JSON.parse(out);
    return json({
      verdict: ['healthy', 'moderate', 'unhealthy'].includes(j.verdict) ? j.verdict : 'moderate',
      score: Math.max(0, Math.min(100, Math.round(Number(j.score) || 0))),
      summary: String(j.summary ?? ''),
      pros: (Array.isArray(j.pros) ? j.pros : []).slice(0, 4).map(String),
      cons: (Array.isArray(j.cons) ? j.cons : []).slice(0, 4).map(String),
      tip: String(j.tip ?? ''),
    });
  } catch {
    console.error('Gemini parse', out.slice(0, 500));
    return json({ error: 'AI analize za ta izdelek ni bilo mogoče pripraviti.' }, 502);
  }
});
