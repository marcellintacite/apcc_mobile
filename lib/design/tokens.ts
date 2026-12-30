// APCC design tokens — single source of truth for brand colors, spacing, shape and type.
// Brand values come from manapc/APCC_DESIGN_SYSTEM.md (navy + construction yellow).
// Feature components must import these tokens or the Paper theme; never raw hex in screens.

import type { TextStyle } from 'react-native';

export const colors = {
  brand: '#171D6A',
  brandHover: '#262D7E',
  brandTint: '#EAECF8',
  accent: '#F5CA45',
  onAccent: '#232033',
  accentTint: '#FBEFC9',
  accentBorder: '#E8CC72',

  ink: '#232033',
  muted: '#5D5967',
  white: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSubtle: '#F6F4EE',
  background: '#F6F4EE',
  border: '#D9D7DE',
  borderStrong: '#B7B4C2',
  overlay: 'rgba(23, 29, 106, 0.32)',
} as const;

export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface ToneStyle {
  fg: string;
  bg: string;
  border: string;
  icon: string;
}

export const tones: Record<Tone, ToneStyle> = {
  success: { fg: '#1D6B45', bg: '#E8F3ED', border: '#BFE0CD', icon: 'check-circle-outline' },
  warning: { fg: '#232033', bg: '#FBEFC9', border: '#E8CC72', icon: 'alert-circle-outline' },
  error: { fg: '#A32018', bg: '#FBEAE8', border: '#F1C1BC', icon: 'close-circle-outline' },
  info: { fg: '#171D6A', bg: '#EAECF8', border: '#C5CAEA', icon: 'information-outline' },
  neutral: { fg: '#5D5967', bg: '#F1F0F3', border: '#D9D7DE', icon: 'minus-circle-outline' },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
  '6xl': 64,
} as const;

export const layout = {
  ...spacing,
  page: 16,
  section: 24,
  card: 16,
  touchTarget: 44,
  buttonHeight: 48,
  contentMaxWidth: 560,
} as const;

export const radius = {
  control: 8,
  card: 12,
  sheet: 16,
  pill: 999,
} as const;

export const motion = {
  fast: 120,
  standard: 180,
  sheet: 220,
} as const;

export const fontFamily = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

export const type: Record<
  'pageTitle' | 'sectionTitle' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'amount' | 'amountLarge',
  TextStyle
> = {
  pageTitle: { fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  sectionTitle: { fontFamily: fontFamily.bold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16 },
  amount: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  amountLarge: {
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
};
