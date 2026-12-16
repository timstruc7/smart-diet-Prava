import type { ReactElement } from "react";
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Rect } from 'react-native-svg';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { ProductRow } from '../components/Bits';
import { Sub } from '../components/UI';
import { C, F, R } from '../theme';
import { useApp } from '../store';
import { findAllergens } from '../allergens';
import type { ScanRecord } from '../types';

const BARS = [3, 1.5, 4, 1.5, 2.5, 1.5, 4, 2, 1.5, 3, 1.5, 4, 2.5, 1.5, 3];

export function HomeScreen({ onScan, onSearch, onOpen, onAllergens, onHistory }: {
  onScan: () => void; onSearch: () => void; onOpen: (r: ScanRecord) => void; onAllergens: () => void; onHistory: () => void;
}) {
  const ins = useSafeAreaInsets();
  const { user, history, allergens } = useApp();
  const mine = allergens ?? [];
  const recent = history.slice(0, 4);
  const healthy = history.filter((r) => (r.ai?.verdict ?? r.analysis.verdict) === 'healthy').length;
  const warned = history.filter((r) => findAllergens(r.product, mine).some((h) => h.kind === 'contains')).length;
  const first = user?.name.split(' ')[0] ?? '';
  const hour = new Date().getHours();
  const hello = hour < 10 ? 'Dobro jutro' : hour < 18 ? 'Dober dan' : 'Dober večer';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingTop: ins.top + 12, paddingHorizontal: 20, paddingBottom: 130, gap: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Logo size={44} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.m, fontSize: 14, color: C.sub }}>{hello},</Text>
          <Text style={{ fontFamily: F.x, fontSize: 22, color: C.ink, letterSpacing: -0.4 }}>{first}</Text>
        </View>
        <Pressable onPress={onSearch} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Išči">
          <Icon name="search" />
        </Pressable>
      </View>

      {/* hero scan card */}
      <Pressable onPress={onScan} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}>
        <LinearGradient colors={['#16B364', '#0A5C36']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 30, padding: 24, minHeight: 250, overflow: 'hidden', justifyContent: 'space-between' }}>
          <Svg width={260} height={200} style={{ position: 'absolute', right: -30, top: -10, opacity: 0.16 }} viewBox="0 0 60 40">
            {BARS.reduce<{ x: number; els: ReactElement[] }>((a, w, i) => {
              a.els.push(<Rect key={i} x={a.x} y={0} width={w} height={40} fill="#fff" />);
              a.x += w + 1.6;
              return a;
            }, { x: 0, els: [] }).els}
          </Svg>
          <View style={{ gap: 8 }}>
            <Text style={{ fontFamily: F.x, fontSize: 34, color: C.white, letterSpacing: -1, lineHeight: 37 }}>Skeniraj{'\n'}izdelek</Text>
            <Text style={{ fontFamily: F.m, fontSize: 15, color: 'rgba(255,255,255,0.85)', maxWidth: 230, lineHeight: 21 }}>
              Črtna koda → hranilne vrednosti, alergeni in ocena v sekundi.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, alignSelf: 'flex-start', height: 54, paddingHorizontal: 22, borderRadius: 27, marginTop: 20 }}>
            <Icon name="scan" color={C.green} />
            <Text style={{ fontFamily: F.b, fontSize: 16, color: C.green }}>Odpri skener</Text>
          </View>
        </LinearGradient>
      </Pressable>

      {/* stats */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat n={history.length} label="skeniranih" />
        <Stat n={healthy} label="zdravih" color={C.green} />
        <Stat n={warned} label="z alergeni" color={warned ? C.red : C.ink} />
      </View>

      {/* allergens */}
      <Pressable onPress={onAllergens} style={{ backgroundColor: C.soft, borderRadius: R.lg, padding: 18, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="shield" color={C.red} />
          <Text style={{ flex: 1, fontFamily: F.b, fontSize: 16, color: C.ink }}>Moji alergeni</Text>
          <Text style={{ fontFamily: F.s, fontSize: 14, color: C.green }}>Uredi</Text>
        </View>
        {mine.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {mine.map((a) => (
              <View key={a.id} style={{ backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 12, height: 30, justifyContent: 'center' }}>
                <Text style={{ fontFamily: F.s, fontSize: 13, color: C.ink }}>{a.label}</Text>
              </View>
            ))}
          </View>
        ) : <Sub>Nisi izbral alergenov.</Sub>}
      </Pressable>

      {/* recent */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: F.b, fontSize: 20, color: C.ink }}>Nazadnje skenirano</Text>
          {history.length > 4 && <Pressable onPress={onHistory}><Text style={{ fontFamily: F.s, fontSize: 14, color: C.green }}>Vse</Text></Pressable>}
        </View>
        {recent.length ? (
          <View style={{ marginHorizontal: -12 }}>
            {recent.map((r) => <ProductRow key={r.product.code} rec={r} hits={findAllergens(r.product, mine)} onPress={() => onOpen(r)} />)}
          </View>
        ) : (
          <Sub>Tu se bodo pokazali izdelki, ki jih skeniraš.</Sub>
        )}
      </View>
    </ScrollView>
  );
}

function Stat({ n, label, color = C.ink }: { n: number; label: string; color?: string }) {
  return (
    <View style={{ flex: 1, borderRadius: R.md, borderWidth: 1, borderColor: C.line, padding: 14, gap: 2 }}>
      <Text style={{ fontFamily: F.x, fontSize: 26, color, letterSpacing: -0.6 }}>{n}</Text>
      <Text style={{ fontFamily: F.m, fontSize: 13, color: C.sub }}>{label}</Text>
    </View>
  );
}
