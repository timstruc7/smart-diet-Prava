import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { C, F, R } from '../theme';
import { Icon } from './Icon';
import type { AllergenHit, ScanRecord, Verdict } from '../types';
import { VERDICT } from '../analysis';

export const vColor = (v: Verdict) => ({ healthy: C.green, moderate: C.amber, unhealthy: C.red }[v]);
export const vSoft = (v: Verdict) => ({ healthy: C.mint, moderate: C.amberSoft, unhealthy: C.redSoft }[v]);

export function ScoreRing({ score, verdict, size = 104 }: { score: number; verdict: Verdict; size?: number }) {
  const sw = size * 0.1;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={vSoft(verdict)} strokeWidth={sw} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={vColor(verdict)} strokeWidth={sw} fill="none"
          strokeDasharray={`${(c * score) / 100} ${c}`} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ fontFamily: F.x, fontSize: size * 0.3, color: C.ink, letterSpacing: -1 }}>{score}</Text>
      <Text style={{ fontFamily: F.m, fontSize: size * 0.11, color: C.mute, marginTop: -2 }}>/ 100</Text>
    </View>
  );
}

export function VerdictPill({ v, big }: { v: Verdict; big?: boolean }) {
  return (
    <View style={[st.pill, { backgroundColor: vSoft(v) }, big && { height: 32, paddingHorizontal: 14 }]}>
      <View style={[st.dot, { backgroundColor: vColor(v) }]} />
      <Text style={[st.pillText, { color: vColor(v) }, big && { fontSize: 14 }]}>{VERDICT[v].label}</Text>
    </View>
  );
}

export function Thumb({ uri, size = 56 }: { uri?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: R.sm, backgroundColor: C.soft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="contain" /> : <Icon name="leaf" color={C.mute} size={size * 0.45} />}
    </View>
  );
}

export function ProductRow({ rec, hits, onPress }: { rec: ScanRecord; hits: AllergenHit[]; onPress: () => void }) {
  const v = rec.ai?.verdict ?? rec.analysis.verdict;
  const contains = hits.filter((h) => h.kind === 'contains');
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.row, pressed && { backgroundColor: C.soft }]}>
      <Thumb uri={rec.product.image} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={1} style={st.name}>{rec.product.name}</Text>
        <Text numberOfLines={1} style={st.brand}>{[rec.product.brand, rec.product.quantity].filter(Boolean).join(' · ') || rec.product.code}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
          <VerdictPill v={v} />
          {contains.length > 0 && (
            <View style={[st.pill, { backgroundColor: C.red }]}>
              <Icon name="alert" size={12} color={C.white} stroke={2.6} />
              <Text style={[st.pillText, { color: C.white }]} numberOfLines={1}>{contains.map((h) => h.label).join(', ')}</Text>
            </View>
          )}
        </View>
      </View>
      <Icon name="chevron" size={18} color={C.mute} />
    </Pressable>
  );
}

export function when(t: number) {
  const d = new Date(t);
  const now = new Date();
  const time = d.toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Danes, ${time}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Včeraj, ${time}`;
  return d.toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric', year: 'numeric' });
}

const st = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 9, borderRadius: 12, alignSelf: 'flex-start', maxWidth: '100%' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontFamily: F.b, fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 12, borderRadius: R.md },
  name: { fontFamily: F.s, fontSize: 16, color: C.ink },
  brand: { fontFamily: F.r, fontSize: 13, color: C.sub },
});
