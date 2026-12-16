import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Card } from '../components/UI';
import { ScoreRing, vColor, vSoft } from '../components/Bits';
import { C, F, R } from '../theme';
import { useApp } from '../store';
import { findAllergens, highlightWords, tagLabel, wordRe } from '../allergens';
import { level, VERDICT } from '../analysis';
import { aiAnalyse, aiErrorMessage } from '../ai';
import type { Level, Product, ScanRecord } from '../types';

export function ProductScreen({ rec: initial, onBack, onProfile }: { rec: ScanRecord; onBack: () => void; onProfile: () => void }) {
  const ins = useSafeAreaInsets();
  const { history, saved, allergens, apiKey, setAi, toggleSaved, isSaved } = useApp();
  const code = initial.product.code;
  const rec = history.find((x) => x.product.code === code) ?? saved.find((x) => x.product.code === code) ?? initial;
  const p = rec.product;
  const mine = allergens ?? [];
  const hits = useMemo(() => findAllergens(p, mine), [p, mine]);
  const contains = hits.filter((h) => h.kind === 'contains');
  const traces = hits.filter((h) => h.kind === 'traces');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const on = isSaved(code);

  const runAi = useCallback(async () => {
    if (!apiKey) return;
    setAiBusy(true);
    setAiErr('');
    try {
      setAi(code, await aiAnalyse(apiKey, p, mine));
    } catch (e) {
      setAiErr(aiErrorMessage(e));
    } finally {
      setAiBusy(false);
    }
  }, [apiKey, code, p, mine, setAi]);

  useEffect(() => {
    if (apiKey && !rec.ai) runAi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, apiKey]);

  const ai = rec.ai;
  const score = ai?.score ?? rec.analysis.score;
  const verdict = ai?.verdict ?? rec.analysis.verdict;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: ins.bottom + 40 }}>
        {/* hero */}
        <View style={{ backgroundColor: C.soft, paddingTop: ins.top + 64, paddingBottom: 28, alignItems: 'center' }}>
          {p.image ? (
            <Image source={{ uri: p.image }} style={{ width: 200, height: 200 }} resizeMode="contain" />
          ) : (
            <View style={{ width: 140, height: 140, borderRadius: 70, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="leaf" size={56} color={C.mute} />
            </View>
          )}
        </View>

        <View style={{ padding: 20, gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Text style={st.title}>{p.name}</Text>
            <Text style={st.meta}>{[p.brand, p.quantity].filter(Boolean).join(' · ')}{p.brand || p.quantity ? '  ·  ' : ''}{p.code}</Text>
          </View>

          {/* ALLERGEN WARNING */}
          {contains.length > 0 && (
            <View style={st.alarm} accessibilityRole="alert">
              <View style={st.alarmIcon}><Icon name="alert" color={C.red} size={30} stroke={2.4} /></View>
              <View style={{ flex: 1 }}>
                <Text style={st.alarmKicker}>Pozor! Vsebuje alergen</Text>
                <Text style={st.alarmText}>{contains.map((h) => h.label.toUpperCase()).join(', ')}</Text>
              </View>
            </View>
          )}
          {traces.length > 0 && (
            <View style={st.traces}>
              <Icon name="alert" color={C.amber} size={22} />
              <Text style={{ flex: 1, fontFamily: F.s, fontSize: 15, color: '#7A4D00' }}>
                Lahko vsebuje sledi: <Text style={{ fontFamily: F.x }}>{traces.map((h) => h.label).join(', ')}</Text>
              </Text>
            </View>
          )}
          {mine.length > 0 && hits.length === 0 && p.ingredients !== '' && (
            <View style={[st.traces, { backgroundColor: C.mint }]}>
              <Icon name="shield" color={C.green} size={22} />
              <Text style={{ flex: 1, fontFamily: F.s, fontSize: 15, color: C.greenDeep }}>Ne vsebuje tvojih alergenov</Text>
            </View>
          )}

          {/* verdict */}
          <Card style={{ flexDirection: 'row', gap: 18, alignItems: 'center', backgroundColor: vSoft(verdict), borderColor: 'transparent' }}>
            <View style={{ backgroundColor: C.white, borderRadius: 70, padding: 6 }}>
              <ScoreRing score={score} verdict={verdict} size={96} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: F.s, fontSize: 13, color: C.sub }}>{ai ? 'AI ocena' : 'Ocena po deklaraciji'}</Text>
              <Text style={{ fontFamily: F.x, fontSize: 30, color: vColor(verdict), letterSpacing: -0.8 }}>{VERDICT[verdict].label}</Text>
              <Text style={{ fontFamily: F.m, fontSize: 14, color: C.ink }}>{VERDICT[verdict].long}</Text>
            </View>
          </Card>

          {/* AI */}
          <AiCard rec={rec} busy={aiBusy} err={aiErr} hasKey={!!apiKey} onRetry={runAi} onProfile={onProfile} />

          {/* pros / cons */}
          {(rec.analysis.pros.length > 0 || rec.analysis.cons.length > 0) && (
            <Card style={{ gap: 14 }}>
              {rec.analysis.pros.length > 0 && (
                <View style={{ gap: 10 }}>
                  <Text style={st.h2}>Prednosti</Text>
                  {rec.analysis.pros.map((t) => <Point key={t} good text={t} />)}
                </View>
              )}
              {rec.analysis.pros.length > 0 && rec.analysis.cons.length > 0 && <View style={{ height: 1, backgroundColor: C.line }} />}
              {rec.analysis.cons.length > 0 && (
                <View style={{ gap: 10 }}>
                  <Text style={st.h2}>Slabosti</Text>
                  {rec.analysis.cons.map((t) => <Point key={t} text={t} />)}
                </View>
              )}
            </Card>
          )}

          <Nutrition p={p} />

          {/* ingredients */}
          <Card style={{ gap: 12 }}>
            <Text style={st.h2}>Sestavine</Text>
            {p.ingredients ? <Ingredients text={p.ingredients} words={highlightWords(mine)} /> : <Text style={st.body}>Sestavine za ta izdelek niso navedene v bazi.</Text>}
            {p.allergenTags.length > 0 && <TagRow title="Alergeni na deklaraciji" tags={p.allergenTags.map(tagLabel)} />}
            {p.traceTags.length > 0 && <TagRow title="Sledi" tags={p.traceTags.map(tagLabel)} />}
            {p.additives.length > 0 && <TagRow title="Aditivi" tags={p.additives} />}
          </Card>

          {(p.nutriscore || p.nova) && (
            <Card style={{ flexDirection: 'row', gap: 12 }}>
              {p.nutriscore && <Badge label="Nutri-Score" value={p.nutriscore.toUpperCase()} color={{ a: '#038141', b: '#85BB2F', c: '#E5B000', d: '#EE8100', e: '#E63E11' }[p.nutriscore]!} />}
              {p.nova && <Badge label="Predelanost (NOVA)" value={String(p.nova)} color={['#038141', '#85BB2F', '#EE8100', '#E63E11'][p.nova - 1] ?? C.mute} />}
            </Card>
          )}

          <Text style={{ fontFamily: F.r, fontSize: 12, color: C.mute, textAlign: 'center', lineHeight: 18 }}>
            Podatki: Open Food Facts. Vedno preveri deklaracijo na embalaži – podatki v bazi so lahko nepopolni.
          </Text>
        </View>
      </ScrollView>

      {/* floating bar */}
      <View style={[st.bar, { paddingTop: ins.top + 8 }]}>
        <Pressable onPress={onBack} style={st.round} accessibilityLabel="Nazaj"><Icon name="back" /></Pressable>
        <Pressable onPress={() => toggleSaved(rec)} style={[st.round, on && { backgroundColor: C.green }]} accessibilityLabel={on ? 'Odstrani iz shranjenih' : 'Shrani'}>
          <Icon name="bookmark" color={on ? C.white : C.ink} fill={on ? C.white : 'none'} />
        </Pressable>
      </View>
    </View>
  );
}

function AiCard({ rec, busy, err, hasKey, onRetry, onProfile }: { rec: ScanRecord; busy: boolean; err: string; hasKey: boolean; onRetry: () => void; onProfile: () => void }) {
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="sparkle" color="#7CF2B0" size={17} />
      </View>
      <Text style={st.h2}>AI analiza</Text>
    </View>
  );
  if (!hasKey) {
    return (
      <Pressable onPress={onProfile}>
        <Card style={{ gap: 8 }}>
          {head}
          <Text style={st.body}>Vklopi AI analizo v profilu in dobi oceno dietetika, povzetek in nasvet za vsak izdelek.</Text>
          <Text style={{ fontFamily: F.s, color: C.green, fontSize: 15 }}>Vklopi AI →</Text>
        </Card>
      </Pressable>
    );
  }
  if (busy) {
    return (
      <Card style={{ gap: 10 }}>
        {head}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={C.green} />
          <Text style={st.body}>AI pregleduje deklaracijo …</Text>
        </View>
      </Card>
    );
  }
  if (err && !rec.ai) {
    return (
      <Card style={{ gap: 8 }}>
        {head}
        <Text style={[st.body, { color: C.red }]}>{err}</Text>
        <Pressable onPress={onRetry}><Text style={{ fontFamily: F.s, color: C.green, fontSize: 15 }}>Poskusi znova</Text></Pressable>
      </Card>
    );
  }
  const ai = rec.ai;
  if (!ai) return null;
  return (
    <Card style={{ gap: 12 }}>
      {head}
      <Text style={[st.body, { color: C.ink }]}>{ai.summary}</Text>
      {ai.pros.map((t) => <Point key={'p' + t} good text={t} />)}
      {ai.cons.map((t) => <Point key={'c' + t} text={t} />)}
      {!!ai.tip && (
        <View style={{ backgroundColor: C.soft, borderRadius: R.sm, padding: 14, gap: 4 }}>
          <Text style={{ fontFamily: F.b, fontSize: 13, color: C.green }}>Nasvet</Text>
          <Text style={[st.body, { color: C.ink }]}>{ai.tip}</Text>
        </View>
      )}
    </Card>
  );
}

function Point({ text, good }: { text: string; good?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: good ? C.mint : C.redSoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        <Icon name={good ? 'check' : 'minus'} size={14} color={good ? C.green : C.red} stroke={3} />
      </View>
      <Text style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: C.ink, lineHeight: 22 }}>{text}</Text>
    </View>
  );
}

const LV: Record<Level, { t: string; c: string; b: string }> = {
  low: { t: 'Nizko', c: C.green, b: C.mint },
  medium: { t: 'Srednje', c: C.amber, b: C.amberSoft },
  high: { t: 'Visoko', c: C.red, b: C.redSoft },
};

function Nutrition({ p }: { p: Product }) {
  const n = p.nutr;
  const fmt = (v?: number, u = 'g') => (v === undefined ? '—' : `${(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toString().replace('.', ',')} ${u}`);
  const rows: { k: string; v: string; l?: Level; sub?: boolean }[] = [
    { k: 'Energija', v: n.kcal === undefined ? '—' : `${n.kcal} kcal` },
    { k: 'Maščobe', v: fmt(n.fat), l: level(p, 'fat') },
    { k: 'od tega nasičene', v: fmt(n.sat), l: level(p, 'sat'), sub: true },
    { k: 'Ogljikovi hidrati', v: fmt(n.carbs) },
    { k: 'od tega sladkorji', v: fmt(n.sugar), l: level(p, 'sugar'), sub: true },
    { k: 'Vlaknine', v: fmt(n.fiber) },
    { k: 'Beljakovine', v: fmt(n.protein) },
    { k: 'Sol', v: fmt(n.salt), l: level(p, 'salt') },
  ];
  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <Text style={st.h2}>Hranilna vrednost</Text>
        <Text style={{ fontFamily: F.m, fontSize: 13, color: C.mute }}>na {p.isDrink ? '100 ml' : '100 g'}</Text>
      </View>
      {rows.map((r, i) => (
        <View key={r.k} style={[st.nrow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line }]}>
          <Text style={[{ flex: 1, fontFamily: r.sub ? F.r : F.m, fontSize: 15, color: r.sub ? C.sub : C.ink }, r.sub && { paddingLeft: 14 }]}>{r.k}</Text>
          {r.l && (
            <View style={{ backgroundColor: LV[r.l].b, borderRadius: 10, paddingHorizontal: 8, height: 22, justifyContent: 'center', marginRight: 10 }}>
              <Text style={{ fontFamily: F.b, fontSize: 11, color: LV[r.l].c }}>{LV[r.l].t}</Text>
            </View>
          )}
          <Text style={{ fontFamily: F.b, fontSize: 15, color: C.ink, minWidth: 70, textAlign: 'right' }}>{r.v}</Text>
        </View>
      ))}
      {p.serving && <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, marginTop: 6 }}>Velikost porcije: {p.serving}</Text>}
    </Card>
  );
}

function Ingredients({ text, words }: { text: string; words: string[] }) {
  const clean = text.replace(/_/g, '');
  if (!words.length) return <Text style={st.body}>{clean}</Text>;
  // Split into plain / highlighted parts.
  const parts: { t: string; hit: boolean }[] = [];
  let rest = clean;
  while (rest) {
    let best: { i: number; len: number } | null = null;
    for (const w of words) {
      const m = wordRe(w).exec(rest);
      if (m) {
        const i = m.index + m[1].length;
        if (!best || i < best.i) best = { i, len: m[2].length };
      }
    }
    if (!best) { parts.push({ t: rest, hit: false }); break; }
    // extend highlight to the end of the word
    let end = best.i + best.len;
    while (end < rest.length && /[a-zA-ZčšžćđČŠŽĆĐ]/.test(rest[end])) end++;
    if (best.i > 0) parts.push({ t: rest.slice(0, best.i), hit: false });
    parts.push({ t: rest.slice(best.i, end), hit: true });
    rest = rest.slice(end);
  }
  return (
    <Text style={st.body}>
      {parts.map((x, i) => x.hit
        ? <Text key={i} style={{ fontFamily: F.x, color: C.red, backgroundColor: C.redSoft }}>{x.t}</Text>
        : <Text key={i}>{x.t}</Text>)}
    </Text>
  );
}

function TagRow({ title, tags }: { title: string; tags: string[] }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: F.s, fontSize: 13, color: C.sub }}>{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {[...new Set(tags)].map((t) => (
          <View key={t} style={{ backgroundColor: C.soft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Text style={{ fontFamily: F.m, fontSize: 13, color: C.ink }}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Badge({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.x, fontSize: 22, color: C.white }}>{value}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: F.s, fontSize: 13, color: C.sub }}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  title: { fontFamily: F.x, fontSize: 28, color: C.ink, letterSpacing: -0.7, lineHeight: 32 },
  meta: { fontFamily: F.r, fontSize: 14, color: C.sub },
  h2: { fontFamily: F.b, fontSize: 18, color: C.ink },
  body: { fontFamily: F.r, fontSize: 15, color: C.sub, lineHeight: 23 },
  alarm: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.red, borderRadius: R.lg, padding: 18 },
  alarmIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  alarmKicker: { fontFamily: F.s, fontSize: 14, color: 'rgba(255,255,255,0.9)' },
  alarmText: { fontFamily: F.x, fontSize: 26, color: C.white, letterSpacing: -0.4, lineHeight: 30, marginTop: 2 },
  traces: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.amberSoft, borderRadius: R.md, padding: 14 },
  nrow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
});
