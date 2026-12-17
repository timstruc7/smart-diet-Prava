import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { ProductRow } from '../components/Bits';
import { WaterCard } from '../components/WaterCard';
import { Sticker, Sub } from '../components/UI';
import { BW, C, F, R, box, hard } from '../theme';
import { useApp } from '../store';
import { findAllergens } from '../allergens';
import type { ScanRecord } from '../types';

const STRIPES = [8, 3, 14, 3, 6, 3, 14, 5, 3, 10, 3, 14, 6, 3, 8];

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
        <View style={{ ...box(C.ink, 3), borderRadius: 14, transform: [{ rotate: '-6deg' }] }}><Logo size={44} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.m, fontSize: 14, color: C.sub }}>{hello},</Text>
          <Text style={{ fontFamily: F.x, fontSize: 22, color: C.ink, letterSpacing: -0.8 }} numberOfLines={1}>{first}!</Text>
        </View>
        <Pressable onPress={onSearch} style={({ pressed }) => [{ width: 48, height: 48, borderRadius: 14, ...box(C.white, 3), alignItems: 'center', justifyContent: 'center' }, pressed && { ...hard(0), transform: [{ translateX: 3 }, { translateY: 3 }] }]} accessibilityLabel="Išči">
          <Icon name="search" stroke={2.6} />
        </Pressable>
      </View>

      {/* hero scan card */}
      <Pressable onPress={onScan} style={({ pressed }) => [{ ...box(C.lime, 7), borderRadius: 28, padding: 22, minHeight: 268, overflow: 'hidden', justifyContent: 'space-between' }, pressed && { ...hard(2), transform: [{ translateX: 5 }, { translateY: 5 }] }]}>
        <View style={{ position: 'absolute', right: -30, bottom: -40, flexDirection: 'row', gap: 4, transform: [{ rotate: '-14deg' }] }} pointerEvents="none">
          {STRIPES.map((w, i) => <View key={i} style={{ width: w * 0.8, height: 150, backgroundColor: C.ink }} />)}
        </View>
        <View style={{ position: 'absolute', right: -6, bottom: 52, width: 150, height: 4, backgroundColor: C.red, transform: [{ rotate: '-14deg' }], boxShadow: `0px 0px 10px ${C.red}` }} pointerEvents="none" />
        <Sticker text="VSE VRSTE ČRTNIH KOD" bg={C.white} rotate={-5} />
        <View style={{ gap: 10, marginTop: 18 }}>
          <Text style={{ fontFamily: F.x, fontSize: 38, color: C.ink, letterSpacing: -2, lineHeight: 40 }}>SKENIRAJ{'\n'}IZDELEK</Text>
          <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, maxWidth: 260, lineHeight: 20 }}>
            Hranilne vrednosti, alergeni in ocena — z ene črtne kode.
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, ...box(C.ink, 0), alignSelf: 'flex-start', height: 54, paddingHorizontal: 20, borderRadius: 16, marginTop: 18 }}>
          <Icon name="scan" color={C.lime} stroke={2.6} />
          <Text style={{ fontFamily: F.d, fontSize: 14, color: C.lime }}>Odpri skener</Text>
        </View>
      </Pressable>

      {/* stats */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stat n={history.length} label="skeniranih" bg={C.white} r={-2} />
        <Stat n={healthy} label="zdravih" bg={C.mint} r={1.5} />
        <Stat n={warned} label="z alergeni" bg={warned ? C.red : C.white} fg={warned ? C.white : C.ink} r={-1.5} />
      </View>

      {user && <WaterCard email={user.email} />}

      {/* allergens */}
      <Pressable onPress={onAllergens} style={{ ...box(C.lilac), borderRadius: R.lg, padding: 18, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="shield" stroke={2.6} />
          <Text style={{ flex: 1, fontFamily: F.d, fontSize: 15, color: C.ink }}>Moji alergeni</Text>
          <View style={{ backgroundColor: C.ink, borderRadius: 10, paddingHorizontal: 10, height: 26, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.b, fontSize: 12, color: C.lilac }}>Uredi</Text>
          </View>
        </View>
        {mine.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {mine.map((a, i) => (
              <View key={a.id} style={{ backgroundColor: C.white, borderWidth: 2, borderColor: C.ink, borderRadius: 14, paddingHorizontal: 12, height: 30, justifyContent: 'center', transform: [{ rotate: `${i % 2 ? 1.5 : -1.5}deg` }] }}>
                <Text style={{ fontFamily: F.b, fontSize: 13, color: C.ink }}>{a.label}</Text>
              </View>
            ))}
          </View>
        ) : <Sub style={{ color: C.ink }}>Nisi izbral alergenov.</Sub>}
      </Pressable>

      {/* recent */}
      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: F.x, fontSize: 19, color: C.ink, letterSpacing: -0.6 }}>Nazadnje skenirano</Text>
          {history.length > 4 && <Pressable onPress={onHistory} style={{ borderBottomWidth: BW, borderBottomColor: C.ink }}><Text style={{ fontFamily: F.b, fontSize: 14, color: C.ink }}>Vse</Text></Pressable>}
        </View>
        {recent.length ? (
          <View>
            {recent.map((r) => <ProductRow key={r.product.code} rec={r} hits={findAllergens(r.product, mine)} onPress={() => onOpen(r)} />)}
          </View>
        ) : (
          <Sub>Tu se bodo pokazali izdelki, ki jih skeniraš.</Sub>
        )}
      </View>
    </ScrollView>
  );
}

function Stat({ n, label, bg, fg = C.ink, r }: { n: number; label: string; bg: string; fg?: string; r: number }) {
  return (
    <View style={{ flex: 1, ...box(bg, 3), borderRadius: R.md, padding: 12, gap: 2, transform: [{ rotate: `${r}deg` }] }}>
      <Text style={{ fontFamily: F.x, fontSize: 28, color: fg, letterSpacing: -1 }}>{n}</Text>
      <Text style={{ fontFamily: F.b, fontSize: 12.5, color: fg }}>{label}</Text>
    </View>
  );
}
