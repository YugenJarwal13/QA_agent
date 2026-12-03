import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';
import { Text } from './Text';

type SwitchProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const W = 44;
const H = 26;
const KNOB = 20;

export function Switch({ value, onValueChange, disabled, accessibilityLabel }: SwitchProps) {
  const { colors } = useTheme();
  const t = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    t.value = withTiming(value ? 1 : 0, { duration: 180 });
  }, [value, t]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.value, [0, 1], [colors.borderStrong, colors.accent]),
  }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * (W - KNOB - 6) }] }));

  return (
    <Pressable
      onPress={() => {
        haptic('selection');
        onValueChange(!value);
      }}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

type ToggleRowProps = SwitchProps & {
  label: string;
  description?: string;
  divider?: boolean;
};

export function ToggleRow({ label, description, divider, value, onValueChange, disabled }: ToggleRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        if (disabled) return;
        haptic('selection');
        onValueChange(!value);
      }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked: value, disabled }}
      style={[styles.row, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}
    >
      <View style={styles.rowText}>
        <Text variant="bodyMedium" style={disabled ? { opacity: 0.5 } : null}>
          {label}
        </Text>
        {description ? (
          <Text variant="secondary" color="secondary" style={disabled ? { opacity: 0.5 } : null}>
            {description}
          </Text>
        ) : null}
      </View>
      <View pointerEvents="none">
        <Switch value={value} onValueChange={onValueChange} disabled={disabled} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: W, height: H, borderRadius: H / 2, padding: 3, justifyContent: 'center' },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: 16, minHeight: 52 },
  rowText: { flex: 1, gap: 2 },
});
