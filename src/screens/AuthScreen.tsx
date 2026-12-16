import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '../components/Logo';
import { Button, Field, Sticker } from '../components/UI';
import { BW, C, F, R, box } from '../theme';
import { useApp } from '../store';
import { Notice, SESSION_DAYS } from '../storage';
import { CLOUD } from '../config';

export function AuthScreen() {
  const { signIn, signUp } = useApp();
  const ins = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setErr('');
    setNote('');
    if (mode === 'up' && name.trim().length < 2) return setErr('Vpiši svoje ime.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Vpiši veljaven e-naslov.');
    if (pw.length < 6) return setErr('Geslo mora imeti vsaj 6 znakov.');
    setBusy(true);
    try {
      if (mode === 'in') await signIn(email, pw);
      else await signUp(name, email, pw);
    } catch (e) {
      if (e instanceof Notice) {
        setNote(e.message);
        setMode('in');
      } else setErr(e instanceof Error ? e.message : 'Napaka pri prijavi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}>
        <View style={{ backgroundColor: C.lime, paddingTop: ins.top + 36, paddingBottom: 70, paddingHorizontal: 24, borderBottomWidth: BW, borderBottomColor: C.ink, overflow: 'hidden' }}>
          {/* barcode stripes in the background */}
          <View style={{ position: 'absolute', right: -20, top: ins.top + 10, flexDirection: 'row', gap: 6, opacity: 0.13, transform: [{ rotate: '12deg' }] }} pointerEvents="none">
            {[10, 4, 16, 4, 8, 4, 16, 6, 4, 12, 4, 16].map((w, i) => <View key={i} style={{ width: w, height: 260, backgroundColor: C.ink }} />)}
          </View>
          <View style={{ ...box(C.ink, 5), borderRadius: 30, alignSelf: 'flex-start', transform: [{ rotate: '-6deg' }] }}>
            <Logo size={92} />
          </View>
          <Text style={{ fontFamily: F.x, fontSize: 48, color: C.ink, marginTop: 26, letterSpacing: -2.5, lineHeight: 50 }}>SMART{'\n'}DIET</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <Sticker text="SKENIRAJ" bg={C.white} rotate={-3} />
            <Sticker text="RAZUMI" bg={C.butter} rotate={2} />
            <Sticker text="JEJ PAMETNEJE" bg={C.lilac} rotate={-2} />
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: -40, gap: 16 }}>
          <View style={{ ...box(C.white, 6), borderRadius: R.lg, padding: 20, gap: 16 }}>
            <View style={{ flexDirection: 'row', borderWidth: BW, borderColor: C.ink, borderRadius: 14, padding: 3, backgroundColor: C.bg }}>
              {(['in', 'up'] as const).map((m) => (
                <Pressable key={m} onPress={() => { setMode(m); setErr(''); setNote(''); }}
                  style={{ flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? C.ink : 'transparent' }}>
                  <Text style={{ fontFamily: F.d, fontSize: 13, color: mode === m ? C.lime : C.ink }}>{m === 'in' ? 'Prijava' : 'Registracija'}</Text>
                </Pressable>
              ))}
            </View>
            {mode === 'up' && <Field label="Ime" value={name} onChangeText={setName} placeholder="Ana" autoComplete="name" />}
            <Field label="E-naslov" value={email} onChangeText={setEmail} placeholder="ana@primer.si" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Field label="Geslo" value={pw} onChangeText={setPw} placeholder="Vsaj 6 znakov" secureTextEntry autoComplete={mode === 'in' ? 'password' : 'new-password'} onSubmitEditing={submit} />
            {!!err && (
              <View style={{ backgroundColor: C.redSoft, borderWidth: 2, borderColor: C.ink, borderRadius: 10, padding: 10 }}>
                <Text style={{ fontFamily: F.b, color: C.ink, fontSize: 14 }}>{err}</Text>
              </View>
            )}
            {!!note && (
              <View style={{ backgroundColor: C.mint, borderWidth: 2, borderColor: C.ink, borderRadius: 10, padding: 10 }}>
                <Text style={{ fontFamily: F.b, color: C.ink, fontSize: 14 }}>{note}</Text>
              </View>
            )}
            <Button title={mode === 'in' ? 'Prijava →' : 'Ustvari račun →'} onPress={submit} loading={busy} />
          </View>
          <Text style={{ fontFamily: F.m, fontSize: 13, color: C.sub, textAlign: 'center' }}>
            Po prijavi ostaneš prijavljen {SESSION_DAYS} dni.{CLOUD ? ' Isti račun deluje na telefonu in računalniku.' : ''}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
