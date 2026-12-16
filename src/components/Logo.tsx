import Svg, { Rect, Path, ClipPath, Defs, G } from 'react-native-svg';

// Smart Diet mark: a leaf whose body is a barcode – "scan what you eat".
export const BARS: [number, number][] = [
  [34, 3.4], [39.6, 1.8], [43.6, 4.4], [50.2, 1.8], [54.2, 3], [59.4, 1.8], [63.4, 4.4], [70, 1.8], [74, 3.4],
];
export const LEAF = 'M26 74C20 44 42 20 82 18C84 54 60 80 26 74Z';

export function Logo({ size = 72, bg = '#121212', leaf = '#C6F135', bar = '#121212' }: { size?: number; bg?: string; leaf?: string; bar?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id="leaf"><Path d={LEAF} /></ClipPath>
      </Defs>
      {bg !== 'none' && <Rect x="0" y="0" width="100" height="100" rx="26" fill={bg} />}
      <Path d={LEAF} fill={leaf} />
      <G clipPath="url(#leaf)">
        {BARS.map(([x, w], i) => <Rect key={i} x={x} y={10} width={w} height={80} fill={bar} />)}
      </G>
      <Path d="M30 70 L17 83" stroke={leaf} strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}
