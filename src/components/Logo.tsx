import Svg, { Defs, LinearGradient, Stop, Rect, Path, ClipPath, G } from 'react-native-svg';

// Smart Diet mark: a leaf whose body is a barcode – "scan what you eat".
export const BARS: [number, number][] = [
  [34, 3.4], [39.6, 1.8], [43.6, 4.4], [50.2, 1.8], [54.2, 3], [59.4, 1.8], [63.4, 4.4], [70, 1.8], [74, 3.4],
];
export const LEAF = 'M26 74C20 44 42 20 82 18C84 54 60 80 26 74Z';

export function Logo({ size = 72, flat = false }: { size?: number; flat?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#16B364" />
          <Stop offset="1" stopColor="#0A5C36" />
        </LinearGradient>
        <ClipPath id="leaf">
          <Path d={LEAF} />
        </ClipPath>
      </Defs>
      {!flat && <Rect x="0" y="0" width="100" height="100" rx="26" fill="url(#g)" />}
      <Path d={LEAF} fill={flat ? '#0E8A4F' : '#FFFFFF'} />
      <G clipPath="url(#leaf)">
        {BARS.map(([x, w], i) => (
          <Rect key={i} x={x} y={10} width={w} height={80} fill={flat ? '#FFFFFF' : '#0E8A4F'} />
        ))}
      </G>
      <Path d="M30 70 L17 83" stroke={flat ? '#0E8A4F' : '#FFFFFF'} strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}
