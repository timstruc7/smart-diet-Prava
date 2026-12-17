// Smart Diet – opomnik za vodo (Supabase Edge Function "water-push").
// GET  -> javni ključ za obvestila (ključa se ustvarita sama ob prvem klicu).
// POST {test:true} (prijavljen uporabnik) -> testno obvestilo na njegove naprave.
// POST (brez telesa, kliče ga Cron vsako uro) -> pošlje opomnik vsem, ki jim je ta ura na vrsti.
// Pri objavi izklopi »Verify JWT«, da jo lahko kliče Cron.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function serviceKey(): string {
  const k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (k) return k;
  try {
    const all = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    return String(Object.values(all)[0] ?? '');
  } catch {
    return '';
  }
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), { auth: { persistSession: false } });

async function vapid(): Promise<{ publicKey: string; privateKey: string }> {
  const { data } = await admin.from('app_secrets').select('value').eq('name', 'vapid').maybeSingle();
  if (data?.value) return JSON.parse(data.value);
  const keys = webpush.generateVAPIDKeys();
  await admin.from('app_secrets').upsert({ name: 'vapid', value: JSON.stringify(keys) }, { onConflict: 'name', ignoreDuplicates: true });
  const { data: again } = await admin.from('app_secrets').select('value').eq('name', 'vapid').single();
  return JSON.parse(again!.value);
}

const MESSAGES = [
  'Čas je za kozarec vode 💧',
  'Požirek vode? Telo ti bo hvaležno 💧',
  'Ne pozabi piti vode 💧',
  'Kozarec vode zdaj = več energije pozneje 💧',
];

function localHour(tz: string, d = new Date()): number {
  try {
    return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(d));
  } catch {
    return d.getUTCHours() + 1;
  }
}

interface Sub { endpoint: string; sub: webpush.PushSubscription; every_h: number; from_h: number; to_h: number; tz: string; last_sent: string | null }

async function send(rows: Sub[], body: string) {
  const keys = await vapid();
  webpush.setVapidDetails('mailto:smartdiet@users.noreply.github.com', keys.publicKey, keys.privateKey);
  let sent = 0;
  for (const r of rows) {
    try {
      await webpush.sendNotification(r.sub, JSON.stringify({ title: 'Smart Diet', body, tag: 'water' }), { TTL: 3600 });
      sent++;
      await admin.from('push_subs').update({ last_sent: new Date().toISOString() }).eq('endpoint', r.endpoint);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // The phone removed the subscription (app deleted, notifications off): forget it.
      if (code === 404 || code === 410) await admin.from('push_subs').delete().eq('endpoint', r.endpoint);
      else console.error('push', code, String(e).slice(0, 200));
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!serviceKey()) return json({ error: 'Strežnik nima ključa (service role).' }, 500);

  if (req.method === 'GET') return json({ publicKey: (await vapid()).publicKey });

  let body: any = null;
  try { body = await req.json(); } catch { /* cron */ }

  if (body?.test) {
    const user = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY') || req.headers.get('apikey') || '', {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: u } = await user.auth.getUser();
    if (!u?.user) return json({ error: 'Prijavi se.' }, 401);
    const { data } = await admin.from('push_subs').select('*').eq('user_id', u.user.id);
    const n = await send((data ?? []) as Sub[], 'Opomnik za vodo deluje 💧');
    return json({ sent: n });
  }

  // Hourly run: who is due now? Safe to call more often: nobody gets two reminders within 50 minutes.
  const { data, error } = await admin.from('push_subs').select('*');
  if (error) return json({ error: error.message }, 500);
  const now = Date.now();
  const due = ((data ?? []) as Sub[]).filter((r) => {
    const h = localHour(r.tz);
    const recent = r.last_sent && now - Date.parse(r.last_sent) < 50 * 60 * 1000;
    return !recent && h >= r.from_h && h <= r.to_h && (h - r.from_h) % Math.max(1, r.every_h) === 0;
  });
  const n = await send(due, MESSAGES[Math.floor(Math.random() * MESSAGES.length)]);
  return json({ due: due.length, sent: n });
});
