import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './PressableScale';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  padded?: boolean;
  tone?: 'surface' | 'elevated' | 'accent';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export function Card({ children, onPress, padded = true, tone = 'surface', style, accessibilityLabel, accessibilityHint }: Props) {
  const { colors, radii } = useTheme();
  const surface: ViewStyle = {
    backgroundColor:
      tone === 'elevated' ? colors.surfaceElevated : tone === 'accent' ? colors.accentSubtle : colors.surface,
    borderColor: tone === 'accent' ? colors.accentSubtle : colors.border,
    borderRadius: radii.lg,
    padding: padded ? 16 : 0,
  };

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        pressedScale={0.985}
        style={[styles.card, surface, style]}
      >
        {children}
      </PressableScale>
    );
  }
  return <View style={[styles.card, surface, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: 'hidden' },
});
