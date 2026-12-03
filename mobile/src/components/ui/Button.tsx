import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type Size = 'md' | 'sm';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  hapticFeedback?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading,
  disabled,
  fullWidth,
  hapticFeedback,
  accessibilityHint,
  style,
}: ButtonProps) {
  const { colors, radii } = useTheme();
  const palette = {
    primary: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    secondary: { bg: colors.surface, fg: colors.text, border: colors.borderStrong },
    subtle: { bg: colors.accentSubtle, fg: colors.accentText, border: colors.accentSubtle },
    ghost: { bg: 'transparent', fg: colors.accentText, border: 'transparent' },
    danger: { bg: colors.errorSubtle, fg: colors.error, border: colors.errorSubtle },
  }[variant];
  const height = size === 'md' ? 48 : 36;
  const inactive = disabled || loading;

  return (
    <PressableScale
      onPress={() => {
        if (hapticFeedback) haptic('light');
        onPress?.();
      }}
      disabled={inactive}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      hitSlop={size === 'sm' ? 6 : 0}
      style={[
        styles.base,
        {
          height,
          paddingHorizontal: size === 'md' ? 18 : 12,
          borderRadius: size === 'md' ? radii.md : radii.sm,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: disabled ? 0.45 : 1,
        },
        fullWidth && styles.full,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <View style={styles.row}>
          {Icon ? <Icon size={size === 'md' ? 18 : 15} color={palette.fg} strokeWidth={2} /> : null}
          <Text variant={size === 'md' ? 'button' : 'buttonSmall'} color={palette.fg} numberOfLines={1}>
            {label}
          </Text>
          {IconRight ? <IconRight size={size === 'md' ? 18 : 15} color={palette.fg} strokeWidth={2} /> : null}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  full: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
