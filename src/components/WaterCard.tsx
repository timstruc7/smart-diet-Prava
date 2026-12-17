import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Icon } from './Icon';
import { Chip } from './UI';
import { C, F, R, box, hard } from '../theme';
import { disableReminder, enableReminder, getReminder, loadWater, pushSupport, Reminder, saveWater, testReminder } from '../water';

const GOAL = 8; // glasses of 2.5 dl = 2 l

export function WaterCard({ email }: { email: string }) {
  const [n, setN] = useState(0);
  const [rem, setRem] = useState<Reminder | null>(null);
  const [open, setOpen] = useState(false);
  const [every, setEvery] = useState(2);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const support = pushSupport();

  useEffect(() => {
    loadWater(email).then(setN);
    getReminder().then((r) => { setRem(r); if (r) setEvery(r.every); });
  }, [email]);

  const add = (d: number) => setN((x) => { const v = Math.max(0, Math.min(20, x + d)); saveWater(email, v); return v; });

  async function turnOn() {
    setBusy(true); setMsg('');
    try {
      const r = { every, from: 8, to: 21 };
      await enableReminder(r);
      setRem(r);
      setMsg(`Opomnik je vklopljen: vsake ${every} h med 8. in 21. uro.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Ni uspelo.');
    } finally { setBusy(false); }
  }
  async function turnOff() {
    setBusy(true); setMsg('');
    try { await disableReminder(); setRem(null); setMsg('Opomnik je izklopljen.'); } catch { setMsg('Ni uspelo.'); } finally { setBusy(false); }
  }
  async function test() {
    setBusy(true); setMsg('');
    try { const s = await testReminder(); setMsg(s ? 'Poslano! Obvestilo bi moralo priti v nekaj sekundah.' : 'Ta naprava še ni prijavljena za obvestila.'); } catch (e) { setMsg(e instanceof Error ? e.message : 'Ni uspelo.'); } finally { setBusy(false); }
  }

  const done = n >= GOAL;
  return (
    <View style={{ ...box('#CFE8FF'), borderRadius: R.lg, padding: 18, gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="drop" stroke={2.6} />
        <Text style={{ flex: 1, fontFamily: F.d, fontSize: 15, color: C.ink }}>Voda danes</Text>
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityLabel="Opomnik" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: rem ? C.ink : C.white, borderWidth: 2, borderColor: C.ink, borderRadius: 10, paddingHorizontal: 10, height: 30 }}>
          <Icon name="bell" size={16} color={rem ? '#CFE8FF' : C.ink} stroke={2.4} />
          <Text style={{ fontFamily: F.b, fontSize: 12, color: rem ? '#CFE8FF' : C.ink }}>{rem ? `vsake ${rem.every} h` : 'Opomnik'}</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => add(-1)} style={btn} accessibilityLabel="Manj"><Icon name="minus" stroke={3} /></Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ fontFamily: F.x, fontSize: 30, color: C.ink, letterSpacing: -1 }}>{n}<Text style={{ fontSize: 16, color: C.sub }}> / {GOAL}</Text></Text>
          <Text style={{ fontFamily: F.m, fontSize: 13, color: C.ink }}>{done ? 'Cilj dosežen! 🎉' : `kozarcev (${(n * 0.25).toFixed(2).replace('.', ',')} l od 2 l)`}</Text>
        </View>
        <Pressable onPress={() => add(1)} style={[btn, { backgroundColor: C.ink }]} accessibilityLabel="Dodaj kozarec"><Icon name="plus" color="#CFE8FF" stroke={3} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {Array.from({ length: GOAL }).map((_, i) => (
          <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, borderWidth: 2, borderColor: C.ink, backgroundColor: i < n ? '#2F80ED' : C.white }} />
        ))}
      </View>

      {open && (
        <View style={{ gap: 10, borderTopWidth: 2, borderTopColor: C.ink, paddingTop: 12 }}>
          {support === 'no' ? (
            <Text style={txt}>Obvestila delujejo v aplikaciji na telefonu (dodani na začetni zaslon).</Text>
          ) : (
            <>
              <Text style={txt}>Pošljem ti obvestilo, da popiješ kozarec vode, med 8. in 21. uro{support === 'install' ? '. Na iPhonu mora biti aplikacija dodana na začetni zaslon.' : '.'}</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {[1, 2, 3].map((h) => <Chip key={h} label={`vsako ${h === 1 ? 'uro' : `${h}. uro`}`} on={every === h} onPress={() => setEvery(h)} />)}
              </View>
              {busy ? <ActivityIndicator color={C.ink} /> : (
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  <Pressable onPress={turnOn} style={[pill, { backgroundColor: C.ink }]}><Text style={[pillT, { color: '#CFE8FF' }]}>{rem ? 'Shrani' : 'Vklopi opomnik'}</Text></Pressable>
                  {rem && <Pressable onPress={test} style={pill}><Text style={pillT}>Pošlji test</Text></Pressable>}
                  {rem && <Pressable onPress={turnOff} style={pill}><Text style={pillT}>Izklopi</Text></Pressable>}
                </View>
              )}
            </>
          )}
          {!!msg && <Text style={[txt, { fontFamily: F.b }]}>{msg}</Text>}
        </View>
      )}
    </View>
  );
}

const btn = { width: 52, height: 52, borderRadius: 16, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center' as const, justifyContent: 'center' as const, ...hard(3) };
const pill = { height: 42, paddingHorizontal: 16, borderRadius: 12, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white, justifyContent: 'center' as const };
const pillT = { fontFamily: F.b, fontSize: 14, color: C.ink };
const txt = { fontFamily: F.m, fontSize: 14, color: C.ink, lineHeight: 20 };
