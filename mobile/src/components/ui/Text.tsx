import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';
import type { TypeVariant } from '@/theme/typography';

type ColorToken = 'text' | 'secondary' | 'tertiary' | 'accent' | 'success' | 'warning' | 'error' | 'onAccent';

export type TextProps = RNTextProps & {
  variant?: TypeVariant;
  color?: ColorToken | (string & {});
  align?: TextStyle['textAlign'];
  tabular?: boolean;
};

function resolveColor(colors: ThemeColors, color: TextProps['color']): string {
  switch (color) {
    case undefined:
    case 'text':
      return colors.text;
    case 'secondary':
      return colors.textSecondary;
    case 'tertiary':
      return colors.textTertiary;
    case 'accent':
      return colors.accentText;
    case 'success':
      return colors.success;
    case 'warning':
      return colors.warning;
    case 'error':
      return colors.error;
    case 'onAccent':
      return colors.onAccent;
    default:
      return color;
  }
}

export function Text({ variant = 'body', color, align, tabular, style, maxFontSizeMultiplier = 1.35, ...rest }: TextProps) {
  const { colors, type } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[
        type[variant],
        { color: resolveColor(colors, color) },
        align ? { textAlign: align } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
      {...rest}
    />
  );
}
