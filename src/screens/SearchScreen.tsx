import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { Thumb } from '../components/Bits';
import { Empty } from '../components/UI';
import { C, F, R } from '../theme';
import { fetchProduct, searchProducts } from '../off';
import type { Product } from '../types';

// Find a product by name or by typing its barcode digits.
export function SearchScreen({ onBack, onPick }: { onBack: () => void; onPick: (p: Product) => void }) {
  const ins = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Product[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function go() {
    const t = q.trim();
    if (!t) return;
    setBusy(true); setErr('');
    try {
      if (/^[\d\s-]{6,}$/.test(t)) {
        const p = await fetchProduct(t);
        if (p) return onPick(p);
        setRes([]);
      } else {
        setRes(await searchProducts(t));
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Napaka pri iskanju.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 10 }}>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, alignItems: 'center' }}>
        <Pressable onPress={onBack} style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, boxShadow: '3px 3px 0px #121212', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Nazaj">
          <Icon name="back" stroke={2.8} />
        </Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, borderRadius: R.sm + 2, paddingHorizontal: 14, height: 48 }}>
          <Icon name="search" color={C.ink} size={20} stroke={2.6} />
          <TextInput autoFocus value={q} onChangeText={setQ} onSubmitEditing={go} returnKeyType="search" placeholder="Ime izdelka ali črtna koda" placeholderTextColor={C.mute} style={{ flex: 1, fontFamily: F.m, fontSize: 16, color: C.ink }} />
        </View>
      </View>
      {busy ? <ActivityIndicator color={C.ink} size="large" style={{ marginTop: 60 }} /> : (
        <FlatList
          data={res ?? []}
          keyExtractor={(p, i) => p.code + i}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 8, paddingBottom: ins.bottom + 30 }}
          ListEmptyComponent={
            err ? <Empty icon="alert" title="Napaka" text={err} />
              : res ? <Empty icon="search" title="Ni zadetkov" text="Poskusi z drugačnim imenom, npr. z znamko in vrsto izdelka." />
              : <Empty icon="search" title="Poišči izdelek" text="Vpiši ime (npr. »Milka čokolada«) ali številke črtne kode, če je skener ne prebere." />
          }
          renderItem={({ item }) => (
            <Pressable onPress={() => onPick(item)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, marginHorizontal: 8, marginBottom: 12, borderRadius: R.lg, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, boxShadow: pressed ? '1px 1px 0px #121212' : '4px 4px 0px #121212' })}>
              <Thumb uri={item.image} />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ fontFamily: F.b, fontSize: 16, color: C.ink }}>{item.name}</Text>
                <Text numberOfLines={1} style={{ fontFamily: F.r, fontSize: 13, color: C.sub }}>{[item.brand, item.quantity].filter(Boolean).join(' · ')}</Text>
              </View>
              <Icon name="chevron" size={20} color={C.ink} stroke={2.6} />
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
