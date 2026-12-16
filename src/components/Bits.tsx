import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { BW, C, F, R, hard } from '../theme';
import { Icon } from './Icon';
import type { AllergenHit, ScanRecord, Verdict } from '../types';
import { VERDICT } from '../analysis';

export const vColor = (v: Verdict) => ({ healthy: C.green, moderate: C.amber, unhealthy: C.red }[v]);
// Loud flat fill per verdict (cards, pills).
export const vFill = (v: Verdict) => ({ healthy: C.lime, moderate: C.butter, unhealthy: C.red }[v]);
export const vSoft = (v: Verdict) => ({ healthy: C.mint, moderate: C.amberSoft, unhealthy: C.redSoft }[v]);

export function ScoreRing({ score, verdict, size = 104 }: { score: number; verdict: Verdict; size?: number }) {
  const sw = size * 0.1;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.soft} strokeWidth={sw} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={C.ink} strokeWidth={sw} fill="none"
          strokeDasharray={`${(c * score) / 100} ${c}`} strokeLinecap="butt"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ fontFamily: F.x, fontSize: size * 0.27, color: C.ink, letterSpacing: -1.2 }}>{score}</Text>
      <Text style={{ fontFamily: F.m, fontSize: size * 0.11, color: C.mute, marginTop: -2 }}>/ 100</Text>
    </View>
  );
}

export function VerdictPill({ v, big }: { v: Verdict; big?: boolean }) {
  return (
    <View style={[st.pill, { backgroundColor: vFill(v) }, big && { height: 32, paddingHorizontal: 14 }]}>
      <Text style={[st.pillText, { color: v === 'unhealthy' ? C.white : C.ink }, big && { fontSize: 14 }]}>{VERDICT[v].label}</Text>
    </View>
  );
}

export function Thumb({ uri, size = 56 }: { uri?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: R.sm, backgroundColor: C.white, borderWidth: BW, borderColor: C.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="contain" /> : <Icon name="leaf" color={C.ink} size={size * 0.42} />}
    </View>
  );
}

export function ProductRow({ rec, hits, onPress }: { rec: ScanRecord; hits: AllergenHit[]; onPress: () => void }) {
  const v = rec.ai?.verdict ?? rec.analysis.verdict;
  const contains = hits.filter((h) => h.kind === 'contains');
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.row, pressed ? { ...hard(1), transform: [{ translateX: 3 }, { translateY: 3 }] } : hard(4)]}>
      <Thumb uri={rec.product.image} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={1} style={st.name}>{rec.product.name}</Text>
        <Text numberOfLines={1} style={st.brand}>{[rec.product.brand, rec.product.quantity].filter(Boolean).join(' · ') || rec.product.code}</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
          <VerdictPill v={v} />
          {contains.length > 0 && (
            <View style={[st.pill, { backgroundColor: C.red }]}>
              <Icon name="alert" size={13} color={C.white} stroke={2.8} />
              <Text style={[st.pillText, { color: C.white }]} numberOfLines={1}>{contains.map((h) => h.label).join(', ')}</Text>
            </View>
          )}
        </View>
      </View>
      <Icon name="chevron" size={20} color={C.ink} stroke={2.6} />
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 10, borderRadius: 13, borderWidth: 2, borderColor: C.ink, alignSelf: 'flex-start', maxWidth: '100%' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontFamily: F.b, fontSize: 12.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: R.lg, backgroundColor: C.white, borderWidth: BW, borderColor: C.ink, marginBottom: 14 },
  name: { fontFamily: F.b, fontSize: 16.5, color: C.ink },
  brand: { fontFamily: F.m, fontSize: 13, color: C.sub },
});
