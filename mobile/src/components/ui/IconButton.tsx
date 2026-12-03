import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from './PressableScale';

type Props = {
  icon: LucideIcon;
  onPress?: () => void;
  accessibilityLabel: string;
  variant?: 'plain' | 'filled' | 'accent';
  size?: number;
  badge?: boolean;
  disabled?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  variant = 'plain',
  size = 40,
  badge,
  disabled,
  color,
  style,
}: Props) {
  const { colors } = useTheme();
  const bg = variant === 'filled' ? colors.surface : variant === 'accent' ? colors.accent : 'transparent';
  const fg = color ?? (variant === 'accent' ? colors.onAccent : colors.text);
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      hitSlop={Math.max(0, (44 - size) / 2)}
      pressedScale={0.92}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2.6,
          backgroundColor: bg,
          borderColor: variant === 'filled' ? colors.border : 'transparent',
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Icon size={Math.round(size * 0.48)} color={fg} strokeWidth={1.9} />
      {badge ? <View style={[styles.badge, { backgroundColor: colors.error, borderColor: colors.bg }]} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  badge: { position: 'absolute', top: 7, right: 7, width: 9, height: 9, borderRadius: 5, borderWidth: 2 },
});
