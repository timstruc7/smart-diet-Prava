import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Card } from '../components/UI';
import { ScoreRing, vFill } from '../components/Bits';
import { Sticker } from '../components/UI';
import { BW, C, F, R, box, hard } from '../theme';
import { useApp } from '../store';
import { findAllergens, highlightWords, tagLabel, wordRe } from '../allergens';
import { level, VERDICT } from '../analysis';
import { aiAnalyse, aiErrorMessage } from '../ai';
import { applyAi, findAlternatives, sanitize } from '../off';
import { analyse } from '../analysis';
import { Thumb, VerdictPill } from '../components/Bits';
import { putShared } from '../cloud';
import { EditProduct } from '../components/EditProduct';
import type { Level, Product, ScanRecord } from '../types';

export function ProductScreen({ rec: initial, onBack, onProfile, onOpen }: { rec: ScanRecord; onBack: () => void; onProfile: () => void; onOpen?: (p: Product) => void }) {
  const ins = useSafeAreaInsets();
  const { history, saved, allergens, setAi, toggleSaved, isSaved, updateProduct } = useApp();
  const code = initial.product.code;
  // Products opened from "alternatives" are not in the history: keep their AI result here.
  const [local, setLocal] = useState<ScanRecord | null>(null);
  const rec = history.find((x) => x.product.code === code) ?? saved.find((x) => x.product.code === code) ?? local ?? initial;
  const p = rec.product;
  const mine = allergens ?? [];
  const ingText = p.ingredientsSl || p.ingredients;
  const hits = useMemo(() => {
    const h = findAllergens({ ...p, ingredients: [p.ingredientsSl, p.ingredients].filter(Boolean).join(' \n ') }, mine);
    // Also trust the AI, which knows e.g. that Milka is chocolate even when the ingredient list is missing.
    for (const a of rec.ai?.myAllergens ?? []) {
      const ex = h.find((x) => x.label.toLowerCase() === a.toLowerCase());
      if (ex) ex.kind = 'contains';
      else h.push({ label: mine.find((m) => m.label.toLowerCase() === a.toLowerCase())?.label ?? a, kind: 'contains' });
    }
    return h;
  }, [p, mine, rec.ai]);
  const contains = hits.filter((h) => h.kind === 'contains');
  const traces = hits.filter((h) => h.kind === 'traces');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const on = isSaved(code);

  const runAi = useCallback(async (prod?: Product) => {
    setAiBusy(true);
    setAiErr('');
    try {
      const base = prod ?? p;
      const res = await aiAnalyse(base, mine);
      const fixed = applyAi(base, res);
      setAi(code, res, fixed !== base ? fixed : undefined);
      setLocal({ ...initial, product: fixed, analysis: fixed !== base ? analyse(fixed) : initial.analysis, ai: res });
    } catch (e) {
      setAiErr(aiErrorMessage(e));
    } finally {
      setAiBusy(false);
    }
  }, [code, p, mine, setAi, initial]);

  useEffect(() => {
    // Older scans may still carry obviously wrong database values: clean them up once.
    const clean = p.fromLabel || p.nutrByAi || p.userEdited ? p : sanitize(p);
    if ((clean.suspect && !p.suspect) || (p.notes?.length && !p.nutrByAi)) {
      updateProduct(clean);
      runAi(clean);
      return;
    }
    // No AI result yet, or one from before the AI also fixed data and translated ingredients.
    if (!rec.ai || rec.ai.nutr === undefined) runAi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const [editing, setEditing] = useState(false);
  function saveEdit(np: Product) {
    updateProduct(np);
    putShared(np).catch(() => {});
    setEditing(false);
    runAi(np);
  }

  const ai = rec.ai;
  const score = ai?.score ?? rec.analysis.score;
  const verdict = ai?.verdict ?? rec.analysis.verdict;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: ins.bottom + 40 }}>
        {/* hero */}
        <View style={{ backgroundColor: vFill(verdict), paddingTop: ins.top + 66, paddingBottom: 30, alignItems: 'center', borderBottomWidth: BW, borderBottomColor: C.ink, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: -30, bottom: -20, flexDirection: 'row', gap: 5, opacity: 0.12, transform: [{ rotate: '-10deg' }] }} pointerEvents="none">
            {[10, 4, 16, 4, 8, 4, 16, 6, 4, 12, 4, 16, 8, 4, 12, 4, 16, 6, 10, 4, 16, 4].map((w, i) => <View key={i} style={{ width: w, height: 160, backgroundColor: C.ink }} />)}
          </View>
          <View style={{ ...box(C.white, 6), borderRadius: 24, padding: 14, transform: [{ rotate: '-3deg' }] }}>
            {p.image ? (
              <Image source={{ uri: p.image }} style={{ width: 170, height: 170 }} resizeMode="contain" />
            ) : (
              <View style={{ width: 130, height: 130, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="leaf" size={64} color={C.ink} stroke={1.8} />
              </View>
            )}
          </View>
        </View>

        <View style={{ padding: 20, gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Text style={st.title}>{p.name}</Text>
            <Text style={st.meta}>{[p.brand, p.quantity].filter(Boolean).join(' · ')}{p.brand || p.quantity ? '  ·  ' : ''}{p.code}</Text>
          </View>

          {/* ALLERGEN WARNING */}
          {contains.length > 0 && (
            <View style={st.alarm} accessibilityRole="alert">
              <Sticker text="POZOR! VSEBUJE ALERGEN" bg={C.butter} rotate={-4} style={{ position: 'absolute', top: -14, left: 14 }} />
              <View style={st.alarmIcon}><Icon name="alert" color={C.ink} size={32} stroke={2.6} /></View>
              <Text style={st.alarmText}>{contains.map((h) => h.label.toUpperCase()).join(', ')}</Text>
            </View>
          )}
          {traces.length > 0 && (
            <View style={st.traces}>
              <Icon name="alert" color={C.ink} size={22} stroke={2.6} />
              <Text style={{ flex: 1, fontFamily: F.s, fontSize: 15, color: C.ink }}>
                Lahko vsebuje sledi: <Text style={{ fontFamily: F.x }}>{traces.map((h) => h.label).join(', ')}</Text>
              </Text>
            </View>
          )}
          {mine.length > 0 && hits.length === 0 && ingText !== '' && (
            <View style={[st.traces, { backgroundColor: C.mint }]}>
              <Icon name="shield" color={C.ink} size={22} stroke={2.6} />
              <Text style={{ flex: 1, fontFamily: F.b, fontSize: 15, color: C.ink }}>Ne vsebuje tvojih alergenov</Text>
            </View>
          )}

          {/* verdict */}
          <Card style={{ flexDirection: 'row', gap: 16, alignItems: 'center', backgroundColor: vFill(verdict) }}>
            <View style={{ ...box(C.white, 3), borderRadius: 70, padding: 5 }}>
              <ScoreRing score={score} verdict={verdict} size={92} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: F.b, fontSize: 13, color: verdict === 'unhealthy' ? C.white : C.ink }}>{ai ? 'AI ocena' : 'Ocena po deklaraciji'}</Text>
              <Text style={{ fontFamily: F.x, fontSize: 25, color: verdict === 'unhealthy' ? C.white : C.ink, letterSpacing: -1.2 }} numberOfLines={1} adjustsFontSizeToFit>{VERDICT[verdict].label.toUpperCase()}</Text>
              <Text style={{ fontFamily: F.m, fontSize: 14, color: verdict === 'unhealthy' ? C.white : C.ink }}>{VERDICT[verdict].long}</Text>
            </View>
          </Card>

          {/* AI */}
          <AiCard rec={rec} busy={aiBusy} err={aiErr} onRetry={() => runAi()} />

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

          {verdict !== 'healthy' && onOpen && <Alternatives p={p} onOpen={onOpen} />}

          <Nutrition p={p} />

          {/* ingredients */}
          <Card style={{ gap: 12 }}>
            <Text style={st.h2}>Sestavine</Text>
            {ingText ? <Ingredients text={ingText} words={highlightWords(mine)} /> : <Text style={st.body}>{aiBusy ? 'AI išče sestavine …' : 'Sestavine za ta izdelek niso znane.'}</Text>}
            {!!p.ingredientsSl && <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute }}>Prevod v slovenščino: AI</Text>}
            {p.allergenTags.length > 0 && <TagRow title="Alergeni na deklaraciji" tags={p.allergenTags.map(tagLabel)} />}
            {p.traceTags.length > 0 && <TagRow title="Sledi" tags={p.traceTags.map(tagLabel)} />}
            {p.additives.length > 0 && <TagRow title="Aditivi" tags={p.additives} />}
          </Card>

          <Pressable onPress={() => setEditing(true)} style={st.editBtn} accessibilityRole="button">
            <Icon name="edit" color={C.ink} size={20} stroke={2.4} />
            <Text style={{ flex: 1, fontFamily: F.b, fontSize: 15, color: C.ink }}>Napačni podatki? Popravi jih</Text>
            <Icon name="chevron" color={C.ink} size={20} stroke={2.6} />
          </Pressable>

          {(p.nutriscore || p.nova) && (
            <Card style={{ flexDirection: 'row', gap: 12 }}>
              {p.nutriscore && <Badge label="Nutri-Score" value={p.nutriscore.toUpperCase()} color={{ a: '#038141', b: '#85BB2F', c: '#E5B000', d: '#EE8100', e: '#E63E11' }[p.nutriscore]!} />}
              {p.nova && <Badge label="Predelanost (NOVA)" value={String(p.nova)} color={['#038141', '#85BB2F', '#EE8100', '#E63E11'][p.nova - 1] ?? C.mute} />}
            </Card>
          )}

          <Text style={{ fontFamily: F.m, fontSize: 12, color: C.sub, textAlign: 'center', lineHeight: 18 }}>
            Podatki: {[p.source ?? 'Open Food Facts', p.fromLabel ? 'fotografija deklaracije' : ''].filter(Boolean).join(' + ')}. Vedno preveri deklaracijo na embalaži – podatki v bazi so lahko nepopolni.
          </Text>
        </View>
      </ScrollView>

      {editing && <EditProduct p={p} onCancel={() => setEditing(false)} onSave={saveEdit} />}

      {/* floating bar */}
      {!editing && <View style={[st.bar, { paddingTop: ins.top + 8 }]}>
        <Pressable onPress={onBack} style={st.round} accessibilityLabel="Nazaj"><Icon name="back" stroke={2.8} /></Pressable>
        <Pressable onPress={() => toggleSaved(rec)} style={[st.round, on && { backgroundColor: C.ink }]} accessibilityLabel={on ? 'Odstrani iz shranjenih' : 'Shrani'}>
          <Icon name="bookmark" color={on ? C.lime : C.ink} fill={on ? C.lime : 'none'} stroke={2.6} />
        </Pressable>
      </View>}
    </View>
  );
}

function Alternatives({ p, onOpen }: { p: Product; onOpen: (p: Product) => void }) {
  const [list, setList] = useState<Product[] | null>(null);
  useEffect(() => {
    let live = true;
    setList(null);
    findAlternatives(p, (x) => analyse(x).score).then((l) => live && setList(l)).catch(() => live && setList([]));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.code]);
  if (list && list.length === 0) return null;
  return (
    <Card style={{ gap: 12, backgroundColor: C.mint }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
          <Icon name="swap" color={C.lime} size={18} stroke={2.4} />
        </View>
        <Text style={st.h2}>Bolj zdrave alternative</Text>
      </View>
      {!list ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={C.ink} />
          <Text style={st.body}>Iščem podobne izdelke …</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 6 }}>
          {list.map((x) => (
            <Pressable key={x.code} onPress={() => onOpen(x)} style={st.alt}>
              <Thumb uri={x.image} size={64} />
              <Text numberOfLines={2} style={{ fontFamily: F.b, fontSize: 13, color: C.ink, lineHeight: 17 }}>{x.name}</Text>
              {!!x.brand && <Text numberOfLines={1} style={{ fontFamily: F.r, fontSize: 12, color: C.sub }}>{x.brand}</Text>}
              <VerdictPill v={analyse(x).verdict} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </Card>
  );
}

function AiCard({ rec, busy, err, onRetry }: { rec: ScanRecord; busy: boolean; err: string; onRetry: () => void }) {
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
        <Icon name="sparkle" color={C.lime} size={18} />
      </View>
      <Text style={st.h2}>AI analiza</Text>
    </View>
  );
  if (busy) {
    return (
      <Card style={{ gap: 10, backgroundColor: C.lilac }}>
        {head}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={C.ink} />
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
    <Card style={{ gap: 12, backgroundColor: C.lilac }}>
      {head}
      <Text style={[st.body, { color: C.ink }]}>{ai.summary}</Text>
      {ai.pros.map((t) => <Point key={'p' + t} good text={t} />)}
      {ai.cons.map((t) => <Point key={'c' + t} text={t} />)}
      {!!ai.tip && (
        <View style={{ ...box(C.white, 3), borderRadius: R.sm, padding: 14, gap: 4 }}>
          <Text style={{ fontFamily: F.d, fontSize: 12, color: C.ink }}>NASVET</Text>
          <Text style={[st.body, { color: C.ink }]}>{ai.tip}</Text>
        </View>
      )}
    </Card>
  );
}

function Point({ text, good }: { text: string; good?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: C.ink, backgroundColor: good ? C.lime : C.red, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={good ? 'check' : 'minus'} size={15} color={good ? C.ink : C.white} stroke={3.2} />
      </View>
      <Text style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: C.ink, lineHeight: 22 }}>{text}</Text>
    </View>
  );
}

const LV: Record<Level, { t: string; c: string; b: string }> = {
  low: { t: 'Nizko', c: C.ink, b: C.lime },
  medium: { t: 'Srednje', c: C.ink, b: C.butter },
  high: { t: 'Visoko', c: C.white, b: C.red },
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
        <View key={r.k} style={[st.nrow, i > 0 && { borderTopWidth: 1.5, borderTopColor: C.ink, borderStyle: 'dashed' }]}>
          <Text style={[{ flex: 1, fontFamily: r.sub ? F.r : F.m, fontSize: 15, color: r.sub ? C.sub : C.ink }, r.sub && { paddingLeft: 14 }]}>{r.k}</Text>
          {r.l && (
            <View style={{ backgroundColor: LV[r.l].b, borderRadius: 8, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 8, height: 24, justifyContent: 'center', marginRight: 10 }}>
              <Text style={{ fontFamily: F.b, fontSize: 11, color: LV[r.l].c }}>{LV[r.l].t}</Text>
            </View>
          )}
          <Text style={{ fontFamily: F.b, fontSize: 15, color: C.ink, minWidth: 70, textAlign: 'right' }}>{r.v}</Text>
        </View>
      ))}
      {p.serving && <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, marginTop: 6 }}>Velikost porcije: {p.serving}</Text>}
      {p.userEdited && <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, marginTop: 6 }}>Podatke je popravil uporabnik Smart Diet.</Text>}
      {p.nutrByAi && <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, marginTop: 6 }}>Manjkajoče ali napačne vrednosti iz baze je popravil AI.</Text>}
      {p.fromLabel && <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, marginTop: 6 }}>Dopolnjeno s fotografije deklaracije.</Text>}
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
        ? <Text key={i} style={{ fontFamily: F.b, color: C.white, backgroundColor: C.red }}> {x.t.toUpperCase()} </Text>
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
          <View key={t} style={{ backgroundColor: C.bg, borderRadius: 8, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ fontFamily: F.b, fontSize: 13, color: C.ink }}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Badge({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 46, height: 46, borderRadius: 12, backgroundColor: color, borderWidth: BW, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }], ...hard(3) }}>
        <Text style={{ fontFamily: F.x, fontSize: 22, color: C.white }}>{value}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: F.s, fontSize: 13, color: C.sub }}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  alt: { width: 140, gap: 6, padding: 10, borderRadius: R.md, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: R.lg, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white },
  title: { fontFamily: F.x, fontSize: 25, color: C.ink, letterSpacing: -1.2, lineHeight: 30 },
  meta: { fontFamily: F.m, fontSize: 14, color: C.sub },
  h2: { fontFamily: F.x, fontSize: 16, color: C.ink, letterSpacing: -0.4 },
  body: { fontFamily: F.r, fontSize: 15.5, color: C.sub, lineHeight: 23 },
  alarm: { flexDirection: 'row', alignItems: 'center', gap: 14, ...box(C.red, 6), borderRadius: R.lg, padding: 18, paddingTop: 24, marginTop: 10, transform: [{ rotate: '-1.2deg' }] },
  alarmIcon: { width: 58, height: 58, borderRadius: 16, ...box(C.butter, 0), alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '6deg' }] },
  alarmText: { flex: 1, fontFamily: F.x, fontSize: 24, color: C.white, letterSpacing: -1, lineHeight: 28 },
  traces: { flexDirection: 'row', alignItems: 'center', gap: 10, ...box(C.butter, 3), borderRadius: R.md, padding: 14 },
  nrow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  round: { width: 48, height: 48, borderRadius: 14, ...box(C.white, 3), alignItems: 'center', justifyContent: 'center' },
});
