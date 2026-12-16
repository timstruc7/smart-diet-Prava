import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { AppProvider, useApp } from './src/store';
import { C, F } from './src/theme';
import { Icon, IconName } from './src/components/Icon';
import { Logo } from './src/components/Logo';
import { AuthScreen } from './src/screens/AuthScreen';
import { AllergensScreen } from './src/screens/AllergensScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ListScreen } from './src/screens/ListScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { ProductScreen } from './src/screens/ProductScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import type { Product, ScanRecord } from './src/types';

type Tab = 'home' | 'history' | 'saved' | 'profile';
type Layer = { k: 'scanner' } | { k: 'search' } | { k: 'allergens' } | { k: 'product'; rec: ScanRecord };

export default function App() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  return (
    <SafeAreaProvider>
      <AppProvider>
        <StatusBar style="dark" />
        {loaded ? <Root /> : <Splash />}
      </AppProvider>
    </SafeAreaProvider>
  );
}

function Splash() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, gap: 20 }}>
      <Logo size={96} />
      <ActivityIndicator color={C.green} />
    </View>
  );
}

function Root() {
  const { ready, user, allergens, addScan } = useApp();
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Layer[]>([]);
  const push = (l: Layer) => setStack((s) => [...s, l]);
  const pop = () => setStack((s) => s.slice(0, -1));
  const top = stack[stack.length - 1];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) { pop(); return true; }
      if (tab !== 'home') { setTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab]);

  useEffect(() => { if (!user) { setStack([]); setTab('home'); } }, [user]);

  if (!ready) return <Splash />;
  if (!user) return <AuthScreen />;
  if (allergens === null) return <AllergensScreen onDone={() => {}} />;

  const found = (p: Product) => {
    const rec = addScan(p);
    // Replace the scanner/search layer with the product page.
    setStack((s) => [...s.filter((l) => l.k !== 'scanner' && l.k !== 'search'), { k: 'product', rec }]);
  };
  const open = (rec: ScanRecord) => push({ k: 'product', rec });

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1 }}>
        {tab === 'home' && <HomeScreen onScan={() => push({ k: 'scanner' })} onSearch={() => push({ k: 'search' })} onOpen={open} onAllergens={() => push({ k: 'allergens' })} onHistory={() => setTab('history')} />}
        {tab === 'history' && <ListScreen kind="history" onOpen={open} />}
        {tab === 'saved' && <ListScreen kind="saved" onOpen={open} />}
        {tab === 'profile' && <ProfileScreen onAllergens={() => push({ k: 'allergens' })} />}
      </View>
      <TabBar tab={tab} setTab={setTab} onScan={() => push({ k: 'scanner' })} />

      {stack.map((l, i) => (
        <View key={i} style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]}>
          {l.k === 'scanner' && <ScannerScreen onClose={pop} onFound={found} onSearch={() => setStack((s) => [...s.slice(0, -1), { k: 'search' }])} />}
          {l.k === 'search' && <SearchScreen onBack={pop} onPick={found} />}
          {l.k === 'allergens' && <AllergensScreen onBack={pop} onDone={pop} />}
          {l.k === 'product' && <ProductScreen rec={l.rec} onBack={pop} onProfile={() => { setStack([]); setTab('profile'); }} />}
        </View>
      ))}
      <StatusBar style={top?.k === 'scanner' ? 'light' : 'dark'} />
    </View>
  );
}

const TABS: { k: Tab; icon: IconName; label: string }[] = [
  { k: 'home', icon: 'home', label: 'Domov' },
  { k: 'history', icon: 'history', label: 'Zgodovina' },
  { k: 'saved', icon: 'bookmark', label: 'Shranjeni' },
  { k: 'profile', icon: 'user', label: 'Profil' },
];

function TabBar({ tab, setTab, onScan }: { tab: Tab; setTab: (t: Tab) => void; onScan: () => void }) {
  const ins = useSafeAreaInsets();
  const item = (t: (typeof TABS)[number]) => {
    const on = tab === t.k;
    return (
      <Pressable key={t.k} onPress={() => setTab(t.k)} style={s.tab} accessibilityRole="tab" accessibilityState={{ selected: on }}>
        <Icon name={t.icon} color={on ? C.green : C.mute} fill={on && t.k === 'saved' ? C.green : 'none'} stroke={on ? 2.4 : 2} />
        <Text style={[s.tabText, on && { color: C.green, fontFamily: F.b }]}>{t.label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.bar, { paddingBottom: Math.max(ins.bottom, 10) }]}>
      {TABS.slice(0, 2).map(item)}
      <View style={{ width: 78, alignItems: 'center' }}>
        <Pressable onPress={onScan} style={({ pressed }) => [s.fab, pressed && { transform: [{ scale: 0.94 }] }]} accessibilityLabel="Skeniraj">
          <Icon name="scan" color={C.white} size={28} stroke={2.2} />
        </Pressable>
      </View>
      {TABS.slice(2).map(item)}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 4 },
  tabText: { fontFamily: F.m, fontSize: 11, color: C.mute },
  fab: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', marginTop: -30, borderWidth: 5, borderColor: C.white, shadowColor: C.green, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});
