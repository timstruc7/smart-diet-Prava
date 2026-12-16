import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { ProductRow, when } from '../components/Bits';
import { Empty, H } from '../components/UI';
import { C, F, R } from '../theme';
import { useApp } from '../store';
import { findAllergens } from '../allergens';
import type { ScanRecord } from '../types';

// Shared by the History and Saved tabs.
export function ListScreen({ kind, onOpen }: { kind: 'history' | 'saved'; onOpen: (r: ScanRecord) => void }) {
  const ins = useSafeAreaInsets();
  const { history, saved, allergens, clearHistory, removeHistory, toggleSaved } = useApp();
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState(false);
  const list = kind === 'history' ? history : saved;
  const mine = allergens ?? [];
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? list.filter((r) => `${r.product.name} ${r.product.brand} ${r.product.code}`.toLowerCase().includes(t)) : list;
  }, [list, q]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={shown}
        keyExtractor={(r) => r.product.code}
        contentContainerStyle={{ paddingTop: ins.top + 12, paddingHorizontal: 20, paddingBottom: 130 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <H>{kind === 'history' ? 'Zgodovina' : 'Shranjeni'}</H>
              {kind === 'history' && list.length > 0 && (
                confirm ? (
                  <View style={{ flexDirection: 'row', gap: 14 }}>
                    <Pressable onPress={() => setConfirm(false)}><Text style={{ fontFamily: F.s, color: C.sub }}>Prekliči</Text></Pressable>
                    <Pressable onPress={() => { clearHistory(); setConfirm(false); }}><Text style={{ fontFamily: F.b, color: C.red }}>Izbriši vse</Text></Pressable>
                  </View>
                ) : (
                  <Pressable onPress={() => setConfirm(true)} hitSlop={10}><Icon name="trash" color={C.ink} stroke={2.4} /></Pressable>
                )
              )}
            </View>
            {list.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, borderRadius: R.sm + 2, paddingHorizontal: 14, height: 48 }}>
                <Icon name="search" color={C.ink} size={20} stroke={2.6} />
                <TextInput value={q} onChangeText={setQ} placeholder="Išči med izdelki" placeholderTextColor={C.mute} style={{ flex: 1, fontFamily: F.m, fontSize: 16, color: C.ink }} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          list.length ? <Empty icon="search" title="Ni zadetkov" text="Poskusi z drugim imenom ali znamko." />
            : kind === 'history' ? <Empty icon="history" title="Še nič skeniranega" text="Vsak skeniran izdelek se samodejno shrani sem." />
            : <Empty icon="bookmark" title="Ni shranjenih izdelkov" text="Na strani izdelka tapni zaznamek zgoraj desno in izdelek se shrani sem." />
        }
        renderItem={({ item }) => (
          <View>
            <ProductRow rec={item} hits={findAllergens(item.product, mine)} onPress={() => onOpen(item)} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: -8, marginBottom: 14 }}>
              <Text style={{ fontFamily: F.m, fontSize: 12, color: C.sub }}>{when(item.at)}</Text>
              <Pressable hitSlop={10} onPress={() => (kind === 'history' ? removeHistory(item.product.code) : toggleSaved(item))}>
                <Text style={{ fontFamily: F.b, fontSize: 12, color: C.ink, textDecorationLine: 'underline' }}>Odstrani</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </View>
  );
}
