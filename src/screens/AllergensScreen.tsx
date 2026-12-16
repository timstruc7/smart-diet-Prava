import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ALLERGENS } from '../allergens';
import { Icon } from '../components/Icon';
import { Button, Chip, H, Sub } from '../components/UI';
import { C, F, R } from '../theme';
import { useApp } from '../store';
import type { Allergen } from '../types';

export function AllergensScreen({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const { allergens, setAllergens } = useApp();
  const ins = useSafeAreaInsets();
  const [sel, setSel] = useState<Allergen[]>(allergens ?? []);
  const [custom, setCustom] = useState('');

  const isOn = (id: string) => sel.some((a) => a.id === id);
  const toggle = (a: Allergen) => setSel((s) => (isOn(a.id) ? s.filter((x) => x.id !== a.id) : [...s, a]));
  const add = () => {
    const label = custom.trim();
    if (!label) return;
    const id = 'c:' + label.toLowerCase();
    if (!isOn(id)) setSel((s) => [...s, { id, label: label.charAt(0).toUpperCase() + label.slice(1), custom: true }]);
    setCustom('');
  };
  const customs = sel.filter((a) => a.custom);

  async function save() {
    await setAllergens(sel);
    onDone();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingTop: ins.top + 16, paddingBottom: 140, gap: 22 }}>
        {onBack && (
          <Pressable onPress={onBack} hitSlop={12} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, boxShadow: '3px 3px 0px #121212', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" stroke={2.8} />
          </Pressable>
        )}
        <View style={{ gap: 8 }}>
          <View style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: C.red, borderWidth: 2.5, borderColor: C.ink, boxShadow: '4px 4px 0px #121212', alignItems: 'center', justifyContent: 'center', marginBottom: 12, transform: [{ rotate: '-8deg' }] }}>
            <Icon name="shield" color={C.white} size={30} stroke={2.6} />
          </View>
          <H>Tvoji alergeni</H>
          <Sub>Izberi, česa ne smeš jesti. Ko skeniraš izdelek, ki to vsebuje, te bomo jasno opozorili.</Sub>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ALLERGENS.map((a) => (
            <Chip key={a.id} label={a.label} on={isOn(a.id)} onPress={() => toggle({ id: a.id, label: a.label })} />
          ))}
        </View>

        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: F.x, fontSize: 16, color: C.ink }}>Dodaj svojega</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput
              value={custom} onChangeText={setCustom} onSubmitEditing={add} returnKeyType="done"
              placeholder="npr. jagode, kivi, kakav" placeholderTextColor={C.mute}
              style={{ flex: 1, height: 52, borderRadius: R.sm + 2, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.m, fontSize: 16, color: C.ink, borderWidth: 2.5, borderColor: C.ink }}
            />
            <Pressable onPress={add} style={{ width: 52, height: 52, borderRadius: R.sm + 2, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', boxShadow: '3px 3px 0px #C6F135' }} accessibilityLabel="Dodaj alergen">
              <Icon name="plus" color={C.lime} stroke={3} />
            </Pressable>
          </View>
          {customs.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {customs.map((a) => <Chip key={a.id} label={a.label} on onRemove={() => toggle(a)} onPress={() => toggle(a)} />)}
            </View>
          )}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, paddingBottom: ins.bottom + 16, backgroundColor: C.bg, borderTopWidth: 2.5, borderTopColor: C.ink, gap: 8 }}>
        <Button title={sel.length ? `Shrani (${sel.length})` : 'Nimam alergij – nadaljuj'} onPress={save} />
      </View>
    </KeyboardAvoidingView>
  );
}
