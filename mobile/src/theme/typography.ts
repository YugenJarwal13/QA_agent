import type { TextStyle } from 'react-native';

export const fontFamilies = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const;

// Weights are expressed through families (not fontWeight) so Android renders
// the correct cut of the custom font.
export const typeScale = {
  display: { fontFamily: fontFamilies.bold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  title: { fontFamily: fontFamilies.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.45 },
  headline: { fontFamily: fontFamilies.semibold, fontSize: 19, lineHeight: 25, letterSpacing: -0.3 },
  section: { fontFamily: fontFamilies.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  body: { fontFamily: fontFamilies.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fontFamilies.medium, fontSize: 15, lineHeight: 22 },
  callout: { fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 20 },
  calloutMedium: { fontFamily: fontFamilies.medium, fontSize: 14, lineHeight: 20 },
  secondary: { fontFamily: fontFamilies.regular, fontSize: 13, lineHeight: 18 },
  secondaryMedium: { fontFamily: fontFamilies.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fontFamilies.medium, fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: fontFamilies.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  button: { fontFamily: fontFamilies.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  buttonSmall: { fontFamily: fontFamilies.semibold, fontSize: 13, lineHeight: 18 },
  mono: { fontFamily: fontFamilies.mono, fontSize: 13, lineHeight: 19 },
  monoSmall: { fontFamily: fontFamilies.mono, fontSize: 11.5, lineHeight: 16 },
  monoMedium: { fontFamily: fontFamilies.monoMedium, fontSize: 13, lineHeight: 19 },
  metric: {
    fontFamily: fontFamilies.semibold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  metricSmall: {
    fontFamily: fontFamilies.semibold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof typeScale;
