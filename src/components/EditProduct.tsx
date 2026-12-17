import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from './Icon';
import { Button, Field, H, Sub } from './UI';
import { C, F, R } from '../theme';
import type { Nutrition, Product } from '../types';

const ROWS: { k: keyof Nutrition; label: string; unit: string }[] = [
  { k: 'kcal', label: 'Energija', unit: 'kcal' },
  { k: 'fat', label: 'Maščobe', unit: 'g' },
  { k: 'sat', label: 'od tega nasičene', unit: 'g' },
  { k: 'carbs', label: 'Ogljikovi hidrati', unit: 'g' },
  { k: 'sugar', label: 'od tega sladkorji', unit: 'g' },
  { k: 'fiber', label: 'Vlaknine', unit: 'g' },
  { k: 'protein', label: 'Beljakovine', unit: 'g' },
  { k: 'salt', label: 'Sol', unit: 'g' },
];

const show = (v?: number) => (v === undefined ? '' : String(v).replace('.', ','));
const parse = (s: string) => {
  const n = parseFloat(s.replace(',', '.').replace(/[^\d.]/g, ''));
  return isFinite(n) && n >= 0 ? n : undefined;
};

// Let the user fix a product by hand. Saved to the shared database, so everyone gets the correction.
export function EditProduct({ p, onCancel, onSave }: { p: Product; onCancel: () => void; onSave: (p: Product) => void }) {
  const ins = useSafeAreaInsets();
  const [name, setName] = useState(p.name === 'Neznan izdelek' ? '' : p.name);
  const [brand, setBrand] = useState(p.brand);
  const [quantity, setQuantity] = useState(p.quantity);
  const [ingredients, setIngredients] = useState(p.ingredientsSl || p.ingredients);
  const [nu, setNu] = useState<Record<string, string>>(Object.fromEntries(ROWS.map((r) => [r.k, show(p.nutr[r.k])])));
  const [err, setErr] = useState('');

  function save() {
    const nutr: Nutrition = {};
    for (const r of ROWS) {
      const raw = nu[r.k].trim();
      if (!raw) continue;
      const v = parse(raw);
      if (v === undefined || (r.k !== 'kcal' && v > 100) || (r.k === 'kcal' && v > 950)) return setErr(`Preveri vrednost »${r.label}«.`);
      nutr[r.k] = r.k === 'kcal' ? Math.round(v) : v;
    }
    if (nutr.sat !== undefined && nutr.fat !== undefined && nutr.sat > nutr.fat) return setErr('Nasičene maščobe ne morejo biti večje od vseh maščob.');
    if (nutr.sugar !== undefined && nutr.carbs !== undefined && nutr.sugar > nutr.carbs) return setErr('Sladkorji ne morejo biti večji od ogljikovih hidratov.');
    const ing = ingredients.trim();
    onSave({
      ...p,
      name: name.trim() || p.name,
      brand: brand.trim(),
      quantity: quantity.trim(),
      nutr,
      ingredients: ing,
      ingredientsSl: undefined,
      suspect: undefined,
      notes: undefined,
      nutrByAi: false,
      userEdited: true,
    });
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: ins.top + 14, paddingHorizontal: 20, paddingBottom: ins.bottom + 40, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={onCancel} accessibilityLabel="Prekliči" style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" stroke={2.8} />
          </Pressable>
          <View style={{ flex: 1 }}><H size={22}>Popravi podatke</H></View>
        </View>
        <Sub>Prepiši z embalaže. Popravek se shrani za vse uporabnike Smart Diet, ki bodo skenirali ta izdelek. Vrednosti so na {p.isDrink ? '100 ml' : '100 g'}.</Sub>

        <Field label="Ime izdelka" value={name} onChangeText={setName} placeholder="npr. Mlečna čokolada z lešniki" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Field label="Znamka" value={brand} onChangeText={setBrand} /></View>
          <View style={{ flex: 1 }}><Field label="Količina" value={quantity} onChangeText={setQuantity} placeholder="npr. 100 g" /></View>
        </View>

        <View style={{ borderRadius: R.lg, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white, padding: 14, gap: 4 }}>
          <Text style={{ fontFamily: F.x, fontSize: 16, color: C.ink, marginBottom: 6 }}>Hranilna vrednost</Text>
          {ROWS.map((r, i) => (
            <View key={r.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderTopWidth: i ? 1.5 : 0, borderTopColor: C.line }}>
              <Text style={{ flex: 1, fontFamily: F.m, fontSize: 15, color: C.ink }}>{r.label}</Text>
              <TextInput
                value={nu[r.k]} onChangeText={(t) => setNu((o) => ({ ...o, [r.k]: t }))} keyboardType="decimal-pad" placeholder="—" placeholderTextColor={C.mute}
                style={{ width: 90, height: 42, borderRadius: 10, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 10, textAlign: 'right', fontFamily: F.b, fontSize: 16, color: C.ink, backgroundColor: C.bg }}
              />
              <Text style={{ width: 34, fontFamily: F.r, fontSize: 14, color: C.sub }}>{r.unit}</Text>
            </View>
          ))}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: F.b, fontSize: 14, color: C.ink }}>Sestavine</Text>
          <TextInput
            value={ingredients} onChangeText={setIngredients} multiline placeholder="Sladkor, lešniki, kakavovo maslo …" placeholderTextColor={C.mute}
            style={{ minHeight: 120, borderRadius: R.sm + 2, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.white, padding: 14, fontFamily: F.r, fontSize: 16, color: C.ink, textAlignVertical: 'top' }}
          />
        </View>

        {!!err && <Text style={{ fontFamily: F.m, fontSize: 14, color: C.red }}>{err}</Text>}
        <Button title="Shrani popravek" icon="check" onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
