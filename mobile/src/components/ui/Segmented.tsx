import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';
import { Text } from './Text';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'md' | 'sm';
};

export function Segmented<T extends string>({ options, value, onChange, size = 'md' }: Props<T>) {
  const { colors, radii, scheme } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const segment = width > 0 ? (width - 4) / options.length : 0;
  const x = useSharedValue(0);
  const measured = useRef(false);

  useEffect(() => {
    if (segment <= 0) return;
    if (!measured.current) {
      // First measurement: place without animating so the indicator mounts in position.
      measured.current = true;
      x.value = index * segment;
      return;
    }
    x.value = withTiming(index * segment, { duration: 200 });
  }, [index, segment, x]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const height = size === 'md' ? 40 : 34;

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.wrap, { height, backgroundColor: colors.surfaceElevated, borderRadius: radii.md }]}
    >
      {segment > 0 ? (
        <Animated.View
          style={[
            styles.indicator,
            {
              width: segment,
              borderRadius: radii.md - 2,
              backgroundColor: scheme === 'dark' ? colors.surfacePressed : colors.surface,
              borderColor: colors.border,
            },
            indicator,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!selected) haptic('selection');
              onChange(o.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={styles.item}
          >
            <Text variant={size === 'md' ? 'calloutMedium' : 'secondaryMedium'} color={selected ? 'text' : 'secondary'} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', padding: 2 },
  indicator: { position: 'absolute', top: 2, bottom: 2, left: 2, borderWidth: 1 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
});
