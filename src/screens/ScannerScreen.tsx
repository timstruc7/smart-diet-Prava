import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BarcodeScanningResult, BarcodeType, CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Icon } from '../components/Icon';
import { Button, H, Sub } from '../components/UI';
import { C, F, R } from '../theme';
import { fetchProduct } from '../off';
import { putShared } from '../cloud';
import { aiErrorMessage, emptyProduct, mergeLabel, readLabel } from '../ai';
import { barcodeFromPhoto, canPhoto, pickPhoto, toJpegBase64 } from '../photo';
import type { Product } from '../types';

// Every symbology the device can read – EAN/UPC on food, but also ITF-14, Code 128/39/93, Codabar, QR, DataMatrix, PDF417, Aztec.
const ALL: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14', 'code128', 'code39', 'code93', 'codabar', 'qr', 'datamatrix', 'pdf417', 'aztec'];

type State = { k: 'scan' } | { k: 'loading'; code: string; what?: string } | { k: 'missing'; code: string } | { k: 'error'; code: string; msg: string };

export function ScannerScreen({ onClose, onFound, onSearch }: {
  onClose: () => void; onFound: (p: Product) => void; onSearch: (q?: string) => void;
}) {
  const ins = useSafeAreaInsets();
  const [perm, ask] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [st, setSt] = useState<State>({ k: 'scan' });
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState('');
  const [camErr, setCamErr] = useState(false);
  const busy = useRef(false);
  const web = Platform.OS === 'web';

  // Native: ask for the camera straight away instead of showing a button first.
  useEffect(() => {
    if (!web && perm && !perm.granted && perm.canAskAgain) ask();
  }, [web, perm, ask]);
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

  // The live camera can miss small, curved or shiny codes; a still photo is much sharper.
  async function photoCode() {
    if (busy.current) return;
    const f = await pickPhoto();
    if (!f) return;
    busy.current = true;
    setSt({ k: 'loading', code: '', what: 'Berem kodo s fotografije…' });
    try {
      const r = await barcodeFromPhoto(f);
      busy.current = false;
      if (r) return lookup(r.data, r.type);
      busy.current = true;
      setSt({ k: 'error', code: '', msg: 'Na fotografiji ni bilo mogoče prebrati kode. Slikaj od bližje, naravnost in ostro, ali vpiši številke pod kodo.' });
    } catch {
      busy.current = true;
      setSt({ k: 'error', code: '', msg: 'Fotografije ni bilo mogoče prebrati.' });
    }
  }

  // Product not in the database: read everything from a photo of the label.
  async function photoLabel(code: string) {
    const f = await pickPhoto();
    if (!f) return;
    setSt({ k: 'loading', code, what: 'AI bere deklaracijo…' });
    try {
      const p = mergeLabel(emptyProduct(code), await readLabel(await toJpegBase64(f)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      putShared(p).catch(() => {});
      onFound(p);
    } catch (e) {
      setSt({ k: 'error', code, msg: aiErrorMessage(e) });
    }
  }

  const again = () => { busy.current = false; setSt({ k: 'scan' }); };

  // In the browser the camera starts at once; the browser itself asks for access only if it needs to.
  if (!web && !perm) return <View style={{ flex: 1, backgroundColor: '#000' }} />;

  if (camErr || (!web && !perm!.granted)) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 28, paddingTop: ins.top + 16, gap: 18 }}>
        <Pressable onPress={onClose} style={s.softBtn}><Icon name="close" stroke={2.8} /></Pressable>
        <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}>
          <View style={{ width: 68, height: 68, borderRadius: 20, backgroundColor: C.lime, borderWidth: 2.5, borderColor: C.ink, boxShadow: '4px 4px 0px #121212', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
            <Icon name="scan" color={C.ink} size={32} stroke={2.6} />
          </View>
          <H>Dovoli dostop do kamere</H>
          <Sub>Kamero potrebujemo samo za branje črtnih kod na izdelkih. Slike se ne shranjujejo.</Sub>
          {web && <Sub>Če si dostop zavrnil: na iPhonu odpri Nastavitve → Aplikacije → Safari → Kamera in izberi »Dovoli«.</Sub>}
          <Button title="Dovoli kamero" onPress={async () => { setCamErr(false); if (!web) await ask(); }} style={{ marginTop: 10 }} />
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
        onMountError={() => setCamErr(true)}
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
        <Pressable onPress={onClose} style={s.glass} accessibilityLabel="Zapri"><Icon name="close" color={C.lime} stroke={2.8} /></Pressable>
        <Text style={{ fontFamily: F.x, color: C.lime, fontSize: 15, letterSpacing: -0.3 }}>SKENIRAJ</Text>
        {/* Browsers (iPhone home-screen app) can't switch the torch on. */}
        {Platform.OS === 'web' ? <View style={{ width: 48 }} /> : <Pressable onPress={() => setTorch((t) => !t)} style={[s.glass, torch && { backgroundColor: C.lime }]} accessibilityLabel="Svetilka">
          <Icon name="flash" color={torch ? C.ink : C.lime} fill={torch ? C.ink : 'none'} stroke={2.6} />
        </Pressable>}
      </View>

      {/* bottom */}
      <View style={[s.bottom, { paddingBottom: ins.bottom + 20 }]}>
        {st.k === 'scan' && (
          <>
            <Text style={s.hint}>Usmeri kamero v črtno kodo. Drži 10–20 cm stran{Platform.OS === 'web' ? ' in poskrbi za dovolj svetlobe.' : '; ob slabi svetlobi prižgi svetilko.'}</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable style={s.action} onPress={() => setManual(true)}>
                <Icon name="keyboard" color={C.ink} stroke={2.4} /><Text style={s.actionText}>Vpiši kodo</Text>
              </Pressable>
              <Pressable style={s.action} onPress={() => onSearch()}>
                <Icon name="search" color={C.ink} stroke={2.4} /><Text style={s.actionText}>Išči po imenu</Text>
              </Pressable>
            </View>
            {canPhoto && (
              <Pressable style={[s.action, { backgroundColor: C.white }]} onPress={photoCode}>
                <Icon name="scan" color={C.ink} stroke={2.4} /><Text style={s.actionText}>Ne prebere? Fotografiraj kodo</Text>
              </Pressable>
            )}
          </>
        )}
        {st.k === 'loading' && (
          <View style={s.sheet}>
            <ActivityIndicator color={C.ink} size="large" />
            <Text style={s.sheetTitle}>{st.what ?? 'Iščem izdelek…'}</Text>
            {!!st.code && <Text style={s.sheetSub}>{st.code}</Text>}
          </View>
        )}
        {(st.k === 'missing' || st.k === 'error') && (
          <View style={s.sheet}>
            <View style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: C.butter, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
              <Icon name="alert" color={C.ink} stroke={2.6} />
            </View>
            <Text style={s.sheetTitle}>{st.k === 'missing' ? 'Izdelka ni v bazi' : 'Napaka pri iskanju'}</Text>
            <Text style={[s.sheetSub, { textAlign: 'center' }]}>
              {st.k === 'missing' ? `Koda ${st.code} še ni v bazi Open Food Facts.${canPhoto ? ' Slikaj deklaracijo in AI prebere podatke z embalaže.' : ' Poskusi ga najti po imenu.'}` : st.msg}
            </Text>
            {st.k === 'missing' && canPhoto && (
              <Button title="Fotografiraj deklaracijo" icon="scan" onPress={() => photoLabel(st.code)} style={{ alignSelf: 'stretch', marginTop: 6 }} />
            )}
            <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 6 }}>
              <Button title="Znova" kind="soft" onPress={st.k === 'error' && st.code ? () => { busy.current = false; lookup(st.code); } : again} style={{ flex: 1 }} />
              <Button title="Išči po imenu" kind={st.k === 'missing' && canPhoto ? 'soft' : undefined} onPress={() => onSearch()} style={{ flex: 1.4 }} />
            </View>
            {st.k === 'error' && <Pressable onPress={again}><Text style={{ fontFamily: F.s, color: C.ink, marginTop: 4, textDecorationLine: 'underline' }}>Skeniraj drugo kodo</Text></Pressable>}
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
      <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 2.5, borderColor: C.ink, padding: 24, paddingBottom: bottom + 24, gap: 14 }}>
        <Text style={s.sheetTitle}>Vpiši črtno kodo</Text>
        <Sub>Številke pod črtno kodo (EAN, UPC …).</Sub>
        <TextInput
          autoFocus value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="npr. 3830001234567"
          placeholderTextColor={C.mute} onSubmitEditing={() => ok && onGo()}
          style={{ height: 58, borderRadius: R.sm + 2, backgroundColor: C.white, paddingHorizontal: 18, fontFamily: F.d, fontSize: 18, letterSpacing: 1.5, color: C.ink, borderWidth: 2.5, borderColor: C.ink }}
        />
        <Button title="Poišči izdelek" onPress={onGo} disabled={!ok} />
      </View>
    </KeyboardAvoidingView>
  );
}

const CW = 34;
const s = StyleSheet.create({
  softBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.white, borderWidth: 2.5, borderColor: C.ink, boxShadow: '3px 3px 0px #121212', alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  glass: { width: 48, height: 48, borderRadius: 14, borderWidth: 2.5, borderColor: C.lime, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: CW, height: CW, borderColor: C.lime },
  tl: { top: 0, left: 0, borderTopWidth: 6, borderLeftWidth: 6, borderTopLeftRadius: 10 },
  tr: { top: 0, right: 0, borderTopWidth: 6, borderRightWidth: 6, borderTopRightRadius: 10 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 6, borderLeftWidth: 6, borderBottomLeftRadius: 10 },
  br: { bottom: 0, right: 0, borderBottomWidth: 6, borderRightWidth: 6, borderBottomRightRadius: 10 },
  laser: { position: 'absolute', left: 14, right: 14, height: 3, borderRadius: 2, backgroundColor: '#FF4A2B', boxShadow: '0px 0px 12px #FF4A2B' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, alignItems: 'center', gap: 18 },
  hint: { fontFamily: F.m, color: 'rgba(255,255,255,0.88)', fontSize: 15, textAlign: 'center', lineHeight: 21, maxWidth: 320 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, paddingHorizontal: 16, borderRadius: 14, backgroundColor: C.lime, borderWidth: 2.5, borderColor: C.ink },
  actionText: { fontFamily: F.b, color: C.ink, fontSize: 15 },
  sheet: { alignSelf: 'stretch', backgroundColor: C.bg, borderRadius: 22, borderWidth: 2.5, borderColor: C.ink, boxShadow: '5px 5px 0px #C6F135', padding: 22, alignItems: 'center', gap: 8 },
  sheetTitle: { fontFamily: F.x, fontSize: 18, color: C.ink, letterSpacing: -0.5 },
  sheetSub: { fontFamily: F.r, fontSize: 14, color: C.sub },
});
