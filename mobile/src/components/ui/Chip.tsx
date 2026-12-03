import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  count?: number;
  dotColor?: string;
  icon?: LucideIcon;
};

export function Chip({ label, selected, onPress, count, dotColor, icon: Icon }: Props) {
  const { colors, radii } = useTheme();
  return (
    <PressableScale
      onPress={() => {
        haptic('selection');
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={count != null ? `${label}, ${count}` : label}
      hitSlop={4}
      style={[
        styles.chip,
        {
          borderRadius: radii.full,
          backgroundColor: selected ? colors.text : colors.surface,
          borderColor: selected ? colors.text : colors.border,
        },
      ]}
    >
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      {Icon ? <Icon size={14} color={selected ? colors.bg : colors.textSecondary} /> : null}
      <Text variant="secondaryMedium" color={selected ? colors.bg : colors.text} numberOfLines={1}>
        {label}
      </Text>
      {count != null ? (
        <Text variant="caption" tabular color={selected ? colors.bg : colors.textTertiary}>
          {count}
        </Text>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 13,
    borderWidth: 1,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
