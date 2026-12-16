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
        <View style={{ width: 66, height: 66, borderRadius: 20, backgroundColor: C.lime, borderWidth: 2.5, borderColor: C.ink, boxShadow: '4px 4px 0px #121212', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] }}>
          <Text style={{ fontFamily: F.x, fontSize: 26, color: C.ink }}>{user.name.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.x, fontSize: 20, color: C.ink, letterSpacing: -0.6 }}>{user.name}</Text>
          <Text style={{ fontFamily: F.r, fontSize: 14, color: C.sub }}>{user.email}</Text>
        </View>
      </View>

      <View style={{ backgroundColor: C.mint, borderWidth: 2.5, borderColor: C.ink, borderRadius: R.md, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name="check" color={C.ink} stroke={3} />
        <Text style={{ flex: 1, fontFamily: F.b, fontSize: 14, color: C.ink, lineHeight: 20 }}>
          Prijavljen si do {until} (še {days} {days === 1 ? 'dan' : days === 2 ? 'dneva' : days <= 4 ? 'dnevi' : 'dni'}).
        </Text>
      </View>

      <View style={{ borderRadius: R.lg, borderWidth: 2.5, borderColor: C.ink, boxShadow: '4px 4px 0px #121212', overflow: 'hidden', backgroundColor: C.white }}>
        <Row icon="shield" title="Moji alergeni" value={allergens?.length ? allergens.map((a) => a.label).join(', ') : 'Brez'} onPress={onAllergens} />
        <Row icon="history" title="Skenirani izdelki" value={String(history.length)} />
        <Row icon="bookmark" title="Shranjeni izdelki" value={String(saved.length)} last />
      </View>

      <View style={{ borderRadius: R.lg, backgroundColor: C.lilac, borderWidth: 2.5, borderColor: C.ink, boxShadow: '4px 4px 0px #121212', padding: 18, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="sparkle" color={C.lime} size={18} />
          </View>
          <Text style={{ flex: 1, fontFamily: F.x, fontSize: 15, color: C.ink }}>AI analiza</Text>
          <View style={{ backgroundColor: apiKey ? C.lime : C.white, borderWidth: 2, borderColor: C.ink, borderRadius: 10, paddingHorizontal: 10, height: 26, justifyContent: 'center', transform: [{ rotate: '3deg' }] }}>
            <Text style={{ fontFamily: F.b, fontSize: 12, color: C.ink }}>{apiKey ? 'Vklopljeno' : 'Izklopljeno'}</Text>
          </View>
        </View>
        <Sub>
          Z AI dobiš oceno dietetika, povzetek in nasvet za vsak izdelek. Uporablja Claude. Vpiši svoj Anthropic API ključ (console.anthropic.com). Ključ ostane šifriran samo na tem telefonu.
        </Sub>
        {apiKey ? (
          <Button title="Odstrani ključ" kind="danger" icon="trash" onPress={async () => { await setApiKey(''); setMsg(''); }} />
        ) : (
          <>
            <TextInput value={key} onChangeText={setKey} placeholder="sk-ant-…" placeholderTextColor={C.mute} autoCapitalize="none" autoCorrect={false} secureTextEntry
              style={{ height: 52, borderRadius: R.sm + 2, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.m, fontSize: 16, color: C.ink, borderWidth: 2.5, borderColor: C.ink }} />
            <Button title="Vklopi AI" icon="key" onPress={saveKey} disabled={!key.trim()} />
          </>
        )}
        {!!msg && <Text style={{ fontFamily: F.m, fontSize: 14, color: msg.startsWith('AI') ? C.ink : C.red }}>{msg}</Text>}
      </View>

      <Button title="Odjava" kind="soft" icon="logout" onPress={signOut} />
      <Text style={{ fontFamily: F.m, fontSize: 12, color: C.sub, textAlign: 'center' }}>Smart Diet 1.0 · podatki o izdelkih: Open Food Facts</Text>
    </ScrollView>
  );
}

function Row({ icon, title, value, onPress, last }: { icon: IconName; title: string; value: string; onPress?: () => void; last?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: pressed ? C.soft : C.white, borderBottomWidth: last ? 0 : 2, borderBottomColor: C.ink })}>
      <Icon name={icon} color={C.ink} size={20} stroke={2.4} />
      <Text style={{ fontFamily: F.b, fontSize: 15, color: C.ink }}>{title}</Text>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontFamily: F.r, fontSize: 14, color: C.sub }}>{value}</Text>
      {onPress && <Icon name="chevron" size={20} color={C.ink} stroke={2.6} />}
    </Pressable>
  );
}
