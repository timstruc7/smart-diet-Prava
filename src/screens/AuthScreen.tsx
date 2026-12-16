import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Logo } from '../components/Logo';
import { Button, Field } from '../components/UI';
import { C, F, R } from '../theme';
import { useApp } from '../store';
import { SESSION_DAYS } from '../storage';

export function AuthScreen() {
  const { signIn, signUp } = useApp();
  const ins = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setErr('');
    if (mode === 'up' && name.trim().length < 2) return setErr('Vpiši svoje ime.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Vpiši veljaven e-naslov.');
    if (pw.length < 6) return setErr('Geslo mora imeti vsaj 6 znakov.');
    setBusy(true);
    try {
      if (mode === 'in') await signIn(email, pw);
      else await signUp(name, email, pw);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Napaka pri prijavi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <LinearGradient colors={['#16B364', '#0A5C36']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ paddingTop: ins.top + 48, paddingBottom: 64, alignItems: 'center', borderBottomLeftRadius: 36, borderBottomRightRadius: 36 }}>
          <View style={{ backgroundColor: C.white, borderRadius: 34, padding: 14 }}>
            <Logo size={88} />
          </View>
          <Text style={{ fontFamily: F.x, fontSize: 40, color: C.white, marginTop: 20, letterSpacing: -1.2 }}>Smart Diet</Text>
          <Text style={{ fontFamily: F.m, fontSize: 16, color: 'rgba(255,255,255,0.85)', marginTop: 6 }}>Skeniraj. Razumi. Jej pametneje.</Text>
        </LinearGradient>

        <View style={{ padding: 24, gap: 16, marginTop: -36 }}>
          <View style={{ backgroundColor: C.white, borderRadius: R.lg, padding: 20, gap: 16, borderWidth: 1, borderColor: C.line }}>
            <View style={{ flexDirection: 'row', backgroundColor: C.soft, borderRadius: 14, padding: 4 }}>
              {(['in', 'up'] as const).map((m) => (
                <Pressable key={m} onPress={() => { setMode(m); setErr(''); }}
                  style={{ flex: 1, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m ? C.white : 'transparent' }}>
                  <Text style={{ fontFamily: F.s, fontSize: 15, color: mode === m ? C.ink : C.sub }}>{m === 'in' ? 'Prijava' : 'Registracija'}</Text>
                </Pressable>
              ))}
            </View>
            {mode === 'up' && <Field label="Ime" value={name} onChangeText={setName} placeholder="Ana" autoComplete="name" />}
            <Field label="E-naslov" value={email} onChangeText={setEmail} placeholder="ana@primer.si" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Field label="Geslo" value={pw} onChangeText={setPw} placeholder="Vsaj 6 znakov" secureTextEntry autoComplete={mode === 'in' ? 'password' : 'new-password'} onSubmitEditing={submit} />
            {!!err && <Text style={{ fontFamily: F.m, color: C.red, fontSize: 14 }}>{err}</Text>}
            <Button title={mode === 'in' ? 'Prijava' : 'Ustvari račun'} onPress={submit} loading={busy} />
          </View>
          <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, textAlign: 'center' }}>
            Po prijavi ostaneš prijavljen {SESSION_DAYS} dni.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
