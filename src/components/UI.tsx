import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { BW, C, F, R, box, hard } from '../theme';
import { Icon, IconName } from './Icon';

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'danger' | 'ink'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const bg = { primary: C.lime, ghost: 'transparent', soft: C.white, danger: C.red, ink: C.ink }[kind];
  const fg = { primary: C.ink, ghost: C.ink, soft: C.ink, danger: C.white, ink: C.lime }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.5 : 1 },
        kind !== 'ghost' && (pressed ? { ...hard(1), transform: [{ translateX: 3 }, { translateY: 3 }] } : hard(4)),
        kind === 'ghost' && { borderWidth: 0 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} color={fg} size={20} stroke={2.4} />}
          <Text style={[s.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.mute} style={s.input} {...p} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  return <View style={[s.card, style as ViewStyle]}>{children}</View>;
}

export function H({ children, size = 26 }: { children: ReactNode; size?: number }) {
  return <Text style={{ fontFamily: F.x, fontSize: size, color: C.ink, letterSpacing: -0.8, lineHeight: size * 1.15 }}>{children}</Text>;
}

export function Sub({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[{ fontFamily: F.m, fontSize: 15.5, color: C.sub, lineHeight: 22 }, style]}>{children}</Text>;
}

// A tilted label, like a price sticker on a market stall.
export function Sticker({ text, bg = C.butter, rotate = -4, style }: { text: string; bg?: string; rotate?: number; style?: ViewStyle }) {
  return (
    <View style={[{ ...box(bg, 3), borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', transform: [{ rotate: `${rotate}deg` }] }, style]}>
      <Text style={{ fontFamily: F.d, fontSize: 11, color: C.ink, letterSpacing: 0.3 }}>{text}</Text>
    </View>
  );
}

export function Chip({ label, on, onPress, onRemove }: { label: string; on?: boolean; onPress?: () => void; onRemove?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.chip, on ? { backgroundColor: C.lime, ...hard(3) } : null, pressed && { transform: [{ translateY: 2 }] }]} accessibilityState={{ selected: !!on }}>
      {on && <Icon name="check" size={16} color={C.ink} stroke={3} />}
      <Text style={s.chipText}>{label}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={10}>
          <Icon name="close" size={14} color={C.ink} stroke={2.8} />
        </Pressable>
      )}
    </Pressable>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 56, paddingHorizontal: 30, gap: 10 }}>
      <View style={{ width: 80, height: 80, borderRadius: 24, ...box(C.lime), alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] }}>
        <Icon name={icon} size={34} color={C.ink} stroke={2.4} />
      </View>
      <Text style={{ fontFamily: F.x, fontSize: 18, color: C.ink, marginTop: 12, textAlign: 'center' }}>{title}</Text>
      <Sub style={{ textAlign: 'center' }}>{text}</Sub>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { height: 58, borderRadius: R.md, borderWidth: BW, borderColor: C.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  btnText: { fontFamily: F.d, fontSize: 15, letterSpacing: -0.2 },
  label: { fontFamily: F.b, fontSize: 13, color: C.ink, textTransform: 'uppercase', letterSpacing: 0.6 },
  input: { height: 56, borderRadius: R.sm, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.m, fontSize: 16, color: C.ink, borderWidth: BW, borderColor: C.ink },
  card: { ...box(C.white), borderRadius: R.lg, padding: 18 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 44, borderRadius: 22, borderWidth: BW, borderColor: C.ink, backgroundColor: C.white },
  chipText: { fontFamily: F.b, fontSize: 14.5, color: C.ink },
});
