import type { ViewStyle } from 'react-native';

// Neo-brutalist "market stall" look: paper ground, ink outlines, hard offset shadows, loud flat colours.
export const C = {
  bg: '#F6F3EA', // paper
  soft: '#ECE7DA',
  line: '#121212',
  ink: '#121212',
  sub: '#4A4A44',
  mute: '#8C887C',
  green: '#12A150',
  greenDeep: '#0B5E32',
  mint: '#BFF5D3',
  amber: '#B87700',
  amberSoft: '#FFE38A',
  red: '#FF4A2B',
  redSoft: '#FFD3C7',
  white: '#FFFFFF',
  lime: '#C6F135',
  lilac: '#CDBEFF',
  butter: '#FFD23F',
  sky: '#A8D8FF',
};

export const F = {
  r: 'SpaceGrotesk_400Regular',
  m: 'SpaceGrotesk_500Medium',
  s: 'SpaceGrotesk_600SemiBold',
  b: 'SpaceGrotesk_700Bold',
  x: 'Unbounded_800ExtraBold',
  d: 'Unbounded_600SemiBold',
};

export const R = { sm: 12, md: 16, lg: 22 };

export const BW = 2.5; // outline width

export const hard = (n = 4, color = C.ink): ViewStyle => ({ boxShadow: `${n}px ${n}px 0px ${color}` });

export const box = (bg: string = C.white, n = 4): ViewStyle => ({
  backgroundColor: bg,
  borderWidth: BW,
  borderColor: C.ink,
  ...hard(n),
});

export const shadow = hard(4);
