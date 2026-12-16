import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../components/Icon';
import { Button, H, Sub } from '../components/UI';
import { C, F, R } from '../theme';
import { useApp } from '../store';

export function ProfileScreen({ onAllergens }: { onAllergens: () => void }) {
  const ins = useSafeAreaInsets();
  const { user, allergens, history, saved, apiKey, setApiKey, signOut } = useApp();
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState('');
  if (!user) return null;
  const until = new Date(user.expires).toLocaleDateString('sl-SI', { day: 'numeric', month: 'long', year: 'numeric' });
  const days = Math.max(0, Math.ceil((user.expires - Date.now()) / 86400000));

  async function saveKey() {
    if (!key.trim().startsWith('sk-ant-')) return setMsg('Ključ se začne z »sk-ant-«.');
    await setApiKey(key);
    setKey('');
    setMsg('AI analiza je vklopljena.');
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: ins.top + 12, paddingHorizontal: 20, paddingBottom: 130, gap: 20 }}>
      <H>Profil</H>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.x, fontSize: 26, color: C.white }}>{user.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.b, fontSize: 20, color: C.ink }}>{user.name}</Text>
          <Text style={{ fontFamily: F.r, fontSize: 14, color: C.sub }}>{user.email}</Text>
        </View>
      </View>

      <View style={{ backgroundColor: C.mint, borderRadius: R.md, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name="check" color={C.green} stroke={2.6} />
        <Text style={{ flex: 1, fontFamily: F.m, fontSize: 14, color: C.greenDeep, lineHeight: 20 }}>
          Prijavljen si do {until} (še {days} {days === 1 ? 'dan' : days === 2 ? 'dneva' : days <= 4 ? 'dnevi' : 'dni'}).
        </Text>
      </View>

      <View style={{ borderRadius: R.lg, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
        <Row icon="shield" title="Moji alergeni" value={allergens?.length ? allergens.map((a) => a.label).join(', ') : 'Brez'} onPress={onAllergens} />
        <Row icon="history" title="Skenirani izdelki" value={String(history.length)} />
        <Row icon="bookmark" title="Shranjeni izdelki" value={String(saved.length)} last />
      </View>

      <View style={{ borderRadius: R.lg, backgroundColor: C.soft, padding: 18, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="sparkle" color="#7CF2B0" size={18} />
          </View>
          <Text style={{ flex: 1, fontFamily: F.b, fontSize: 17, color: C.ink }}>AI analiza (Claude)</Text>
          <View style={{ backgroundColor: apiKey ? C.green : C.line, borderRadius: 10, paddingHorizontal: 10, height: 24, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.b, fontSize: 12, color: apiKey ? C.white : C.sub }}>{apiKey ? 'Vklopljeno' : 'Izklopljeno'}</Text>
          </View>
        </View>
        <Sub>
          Z AI dobiš oceno dietetika, povzetek in nasvet za vsak izdelek. Vpiši svoj Anthropic API ključ (console.anthropic.com). Ključ ostane šifriran samo na tem telefonu.
        </Sub>
        {apiKey ? (
          <Button title="Odstrani ključ" kind="danger" icon="trash" onPress={async () => { await setApiKey(''); setMsg(''); }} />
        ) : (
          <>
            <TextInput value={key} onChangeText={setKey} placeholder="sk-ant-…" placeholderTextColor={C.mute} autoCapitalize="none" autoCorrect={false} secureTextEntry
              style={{ height: 52, borderRadius: R.sm + 2, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.m, fontSize: 16, color: C.ink, borderWidth: 1, borderColor: C.line }} />
            <Button title="Vklopi AI" icon="key" onPress={saveKey} disabled={!key.trim()} />
          </>
        )}
        {!!msg && <Text style={{ fontFamily: F.m, fontSize: 14, color: msg.startsWith('AI') ? C.green : C.red }}>{msg}</Text>}
      </View>

      <Button title="Odjava" kind="soft" icon="logout" onPress={signOut} />
      <Text style={{ fontFamily: F.r, fontSize: 12, color: C.mute, textAlign: 'center' }}>Smart Diet 1.0 · podatki o izdelkih: Open Food Facts</Text>
    </ScrollView>
  );
}

function Row({ icon, title, value, onPress, last }: { icon: IconName; title: string; value: string; onPress?: () => void; last?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: pressed ? C.soft : C.white, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line })}>
      <Icon name={icon} color={C.sub} size={20} />
      <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink }}>{title}</Text>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontFamily: F.r, fontSize: 14, color: C.sub }}>{value}</Text>
      {onPress && <Icon name="chevron" size={18} color={C.mute} />}
    </Pressable>
  );
}
