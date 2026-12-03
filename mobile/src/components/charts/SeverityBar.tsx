import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { Severity } from '@/api/types';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { SEVERITIES, severityLabel } from '@/utils/severity';

type Props = {
  counts: Record<Severity, number>;
  height?: number;
  legend?: boolean;
};

/** Stacked proportion bar of findings by severity. */
export function SeverityBar({ counts, height = 10, legend = true }: Props) {
  const { colors } = useTheme();
  const total = SEVERITIES.reduce((n, s) => n + counts[s], 0);
  const grow = useSharedValue(0);

  useEffect(() => {
    grow.value = 0;
    grow.value = withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) });
  }, [total, grow]);

  const growStyle = useAnimatedStyle(() => ({ width: `${grow.value * 100}%` }));
  const description = SEVERITIES.filter((s) => counts[s] > 0)
    .map((s) => `${counts[s]} ${severityLabel[s]}`)
    .join(', ');

  return (
    <View accessible accessibilityLabel={total ? `Findings by severity: ${description}` : 'No findings'}>
      <View style={[styles.track, { height, borderRadius: height / 2, backgroundColor: colors.chart.track }]}>
        {total > 0 ? (
          <Animated.View style={[styles.row, growStyle]}>
            {SEVERITIES.filter((s) => counts[s] > 0).map((s, i) => (
              <View
                key={s}
                style={{
                  flex: counts[s],
                  backgroundColor: colors.severity[s].solid,
                  marginLeft: i === 0 ? 0 : 2,
                }}
              />
            ))}
          </Animated.View>
        ) : null}
      </View>
      {legend ? (
        <View style={styles.legend}>
          {SEVERITIES.map((s) => (
            <View key={s} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.severity[s].solid, opacity: counts[s] ? 1 : 0.35 }]} />
              <Text variant="caption" color={counts[s] ? 'secondary' : 'tertiary'}>
                {severityLabel[s]}
              </Text>
              <Text variant="caption" tabular color={counts[s] ? 'text' : 'tertiary'}>
                {counts[s]}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden', flexDirection: 'row' },
  row: { flexDirection: 'row', height: '100%' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 2 },
});
