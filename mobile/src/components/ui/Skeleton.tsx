import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

type Props = { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> };

export function Skeleton({ width = '100%', height = 14, radius = 6, style }: Props) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    t.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
    return () => cancelAnimation(t);
  }, [t, reduced]);
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.value, [0, 1], [colors.skeleton, colors.skeletonHighlight]),
  }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.skeleton }, animated, style]}
    />
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  const { colors, radii } = useTheme();
  return (
    <View
      accessibilityLabel="Loading"
      style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radii.lg }]}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
          <Skeleton width={32} height={32} radius={8} />
          <View style={styles.lines}>
            <Skeleton width={`${70 - (i % 3) * 12}%`} height={13} />
            <Skeleton width={`${42 + (i % 2) * 14}%`} height={11} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function SkeletonMetrics() {
  return (
    <View style={styles.metrics}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.metric}>
          <Skeleton width={56} height={10} />
          <Skeleton width={44} height={24} style={{ marginTop: 10 }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  lines: { flex: 1, gap: 8 },
  metrics: { flexDirection: 'row', gap: 12 },
  metric: { flex: 1, padding: 14 },
});
