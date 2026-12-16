import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BarcodeScanningResult, BarcodeType, CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Icon } from '../components/Icon';
import { Button, H, Sub } from '../components/UI';
import { C, F, R } from '../theme';
import { fetchProduct } from '../off';
import type { Product } from '../types';

// Every symbology the device can read – EAN/UPC on food, but also ITF-14, Code 128/39/93, Codabar, QR, DataMatrix, PDF417, Aztec.
const ALL: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14', 'code128', 'code39', 'code93', 'codabar', 'qr', 'datamatrix', 'pdf417', 'aztec'];

type State = { k: 'scan' } | { k: 'loading'; code: string } | { k: 'missing'; code: string } | { k: 'error'; code: string; msg: string };

export function ScannerScreen({ onClose, onFound, onSearch }: {
  onClose: () => void; onFound: (p: Product) => void; onSearch: (q?: string) => void;
}) {
  const ins = useSafeAreaInsets();
  const [perm, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [st, setSt] = useState<State>({ k: 'scan' });
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const busy = useRef(false);
  const line = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(line, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(line, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [line]);

  async function lookup(raw: string, type = '') {
    if (busy.current) return;
    busy.current = true;
    setManual(false);
    setSt({ k: 'loading', code: raw });
    try {
      const p = await fetchProduct(raw, type);
      if (p) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onFound(p);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        setSt({ k: 'missing', code: raw });
      }
    } catch (e) {
      setSt({ k: 'error', code: raw, msg: e instanceof Error ? e.message : 'Napaka' });
    }
  }

  const onScan = (r: BarcodeScanningResult) => {
    if (busy.current || !r.data) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    lookup(r.data, r.type);
  };

  const again = () => { busy.current = false; setSt({ k: 'scan' }); };

  if (!perm) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (!perm.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 28, paddingTop: ins.top + 16, gap: 18 }}>
        <Pressable onPress={onClose} style={s.softBtn}><Icon name="close" /></Pressable>
        <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="scan" color={C.green} size={32} />
          </View>
          <H>Dovoli dostop do kamere</H>
          <Sub>Kamero potrebujemo samo za branje črtnih kod na izdelkih. Slike se ne shranjujejo.</Sub>
          <Button title="Dovoli kamero" onPress={ask} style={{ marginTop: 10 }} />
          <Button title="Vpiši kodo ročno" kind="soft" icon="keyboard" onPress={() => { setManual(true); }} />
        </View>
        {manual && <ManualSheet code={code} setCode={setCode} onClose={() => setManual(false)} onGo={() => lookup(code)} bottom={ins.bottom} />}
      </View>
    );
  }

  const ty = line.interpolate({ inputRange: [0, 1], outputRange: [8, 168] });

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        autofocus="on"
        barcodeScannerSettings={{ barcodeTypes: ALL }}
        onBarcodeScanned={st.k === 'scan' && !manual ? onScan : undefined}
      />
      {/* dimmed frame */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} />
        <View style={{ flexDirection: 'row', height: 180 }}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} />
          <View style={{ width: '82%', maxWidth: 340 }}>
            {[s.tl, s.tr, s.bl, s.br].map((c, i) => <View key={i} style={[s.corner, c]} />)}
            {st.k === 'scan' && <Animated.View style={[s.laser, { transform: [{ translateY: ty }] }]} />}
          </View>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} />
        </View>
        <View style={{ flex: 1.3, backgroundColor: 'rgba(0,0,0,0.55)' }} />
      </View>

      {/* top bar */}
      <View style={[s.top, { paddingTop: ins.top + 10 }]}>
        <Pressable onPress={onClose} style={s.glass} accessibilityLabel="Zapri"><Icon name="close" color={C.white} /></Pressable>
        <Text style={{ fontFamily: F.b, color: C.white, fontSize: 17 }}>Skeniraj izdelek</Text>
        <Pressable onPress={() => setTorch((t) => !t)} style={[s.glass, torch && { backgroundColor: C.white }]} accessibilityLabel="Svetilka">
          <Icon name="flash" color={torch ? C.ink : C.white} fill={torch ? C.ink : 'none'} />
        </Pressable>
      </View>

      {/* bottom */}
      <View style={[s.bottom, { paddingBottom: ins.bottom + 20 }]}>
        {st.k === 'scan' && (
          <>
            <Text style={s.hint}>Usmeri kamero v črtno kodo. Drži 10–20 cm stran; ob slabi svetlobi prižgi svetilko.</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable style={s.action} onPress={() => setManual(true)}>
                <Icon name="keyboard" color={C.white} /><Text style={s.actionText}>Vpiši kodo</Text>
              </Pressable>
              <Pressable style={s.action} onPress={() => onSearch()}>
                <Icon name="search" color={C.white} /><Text style={s.actionText}>Išči po imenu</Text>
              </Pressable>
            </View>
          </>
        )}
        {st.k === 'loading' && (
          <View style={s.sheet}>
            <ActivityIndicator color={C.green} size="large" />
            <Text style={s.sheetTitle}>Iščem izdelek…</Text>
            <Text style={s.sheetSub}>{st.code}</Text>
          </View>
        )}
        {(st.k === 'missing' || st.k === 'error') && (
          <View style={s.sheet}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.amberSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="alert" color={C.amber} />
            </View>
            <Text style={s.sheetTitle}>{st.k === 'missing' ? 'Izdelka ni v bazi' : 'Napaka pri iskanju'}</Text>
            <Text style={[s.sheetSub, { textAlign: 'center' }]}>
              {st.k === 'missing' ? `Koda ${st.code} še ni v bazi Open Food Facts. Poskusi ga najti po imenu.` : st.msg}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 6 }}>
              <Button title="Znova" kind="soft" onPress={st.k === 'error' ? () => { busy.current = false; lookup(st.code); } : again} style={{ flex: 1 }} />
              <Button title="Išči po imenu" onPress={() => onSearch()} style={{ flex: 1.4 }} />
            </View>
            {st.k === 'error' && <Pressable onPress={again}><Text style={{ fontFamily: F.s, color: C.green, marginTop: 4 }}>Skeniraj drugo kodo</Text></Pressable>}
          </View>
        )}
      </View>

      {manual && <ManualSheet code={code} setCode={setCode} onClose={() => setManual(false)} onGo={() => lookup(code)} bottom={ins.bottom} />}
    </View>
  );
}

function ManualSheet({ code, setCode, onClose, onGo, bottom }: { code: string; setCode: (s: string) => void; onClose: () => void; onGo: () => void; bottom: number }) {
  const ok = code.replace(/\D/g, '').length >= 6;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }]}>
      <Pressable style={{ flex: 1 }} onPress={onClose} />
      <View style={{ backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: bottom + 24, gap: 14 }}>
        <Text style={s.sheetTitle}>Vpiši črtno kodo</Text>
        <Sub>Številke pod črtno kodo (EAN, UPC …).</Sub>
        <TextInput
          autoFocus value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="npr. 3830001234567"
          placeholderTextColor={C.mute} onSubmitEditing={() => ok && onGo()}
          style={{ height: 58, borderRadius: R.sm + 2, backgroundColor: C.soft, paddingHorizontal: 18, fontFamily: F.s, fontSize: 20, letterSpacing: 1.5, color: C.ink, borderWidth: 1, borderColor: C.line }}
        />
        <Button title="Poišči izdelek" onPress={onGo} disabled={!ok} />
      </View>
    </KeyboardAvoidingView>
  );
}

const CW = 34;
const s = StyleSheet.create({
  softBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  glass: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: CW, height: CW, borderColor: C.white },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 18 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 18 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 18 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 18 },
  laser: { position: 'absolute', left: 14, right: 14, height: 3, borderRadius: 2, backgroundColor: '#3DF08F', shadowColor: '#3DF08F', shadowOpacity: 0.9, shadowRadius: 8, elevation: 4 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, alignItems: 'center', gap: 18 },
  hint: { fontFamily: F.m, color: 'rgba(255,255,255,0.88)', fontSize: 15, textAlign: 'center', lineHeight: 21, maxWidth: 320 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, paddingHorizontal: 18, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.18)' },
  actionText: { fontFamily: F.s, color: C.white, fontSize: 15 },
  sheet: { alignSelf: 'stretch', backgroundColor: C.white, borderRadius: 26, padding: 22, alignItems: 'center', gap: 8 },
  sheetTitle: { fontFamily: F.b, fontSize: 20, color: C.ink },
  sheetSub: { fontFamily: F.r, fontSize: 14, color: C.sub },
});
