import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { C, F, R } from '../theme';
import { Icon, IconName } from './Icon';

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'soft' | 'danger'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const bg = { primary: C.green, ghost: 'transparent', soft: C.soft, danger: C.redSoft }[kind];
  const fg = { primary: C.white, ghost: C.green, soft: C.ink, danger: C.red }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Icon name={icon} color={fg} size={20} />}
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

export function H({ children, size = 28 }: { children: ReactNode; size?: number }) {
  return <Text style={{ fontFamily: F.x, fontSize: size, color: C.ink, letterSpacing: -0.6, lineHeight: size * 1.12 }}>{children}</Text>;
}

export function Sub({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[{ fontFamily: F.r, fontSize: 15, color: C.sub, lineHeight: 22 }, style]}>{children}</Text>;
}

export function Chip({ label, on, onPress, onRemove }: { label: string; on?: boolean; onPress?: () => void; onRemove?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && { backgroundColor: C.green, borderColor: C.green }]} accessibilityState={{ selected: !!on }}>
      {on && <Icon name="check" size={16} color={C.white} stroke={2.6} />}
      <Text style={[s.chipText, on && { color: C.white }]}>{label}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={10}>
          <Icon name="close" size={14} color={on ? C.white : C.sub} stroke={2.4} />
        </Pressable>
      )}
    </Pressable>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 60, paddingHorizontal: 30, gap: 10 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} color={C.green} />
      </View>
      <Text style={{ fontFamily: F.b, fontSize: 18, color: C.ink, marginTop: 6 }}>{title}</Text>
      <Sub style={{ textAlign: 'center' }}>{text}</Sub>
    </View>
  );
}

const s = StyleSheet.create({
  btn: { height: 56, borderRadius: R.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  btnText: { fontFamily: F.s, fontSize: 16 },
  label: { fontFamily: F.s, fontSize: 13, color: C.sub },
  input: { height: 54, borderRadius: R.sm + 2, backgroundColor: C.soft, paddingHorizontal: 16, fontFamily: F.m, fontSize: 16, color: C.ink, borderWidth: 1, borderColor: C.line },
  card: { backgroundColor: C.white, borderRadius: R.lg, padding: 18, borderWidth: 1, borderColor: C.line },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 42, borderRadius: 21, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white },
  chipText: { fontFamily: F.s, fontSize: 14, color: C.ink },
});
