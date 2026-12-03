import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import type { SessionSummary, Severity } from '@/api/types';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDateTime, parseServerDate, pluralize } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { SEVERITIES, totalOf } from '@/utils/severity';

type Props = {
  sessions: SessionSummary[];
  height?: number;
  onOpen?: (session: SessionSummary) => void;
};

const STACK_ORDER: Severity[] = [...SEVERITIES].reverse();

function Bar({
  session,
  max,
  height,
  progress,
  selected,
  onPress,
}: {
  session: SessionSummary;
  max: number;
  height: number;
  progress: SharedValue<number>;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, radii } = useTheme();
  const total = totalOf(session.findings_by_severity);
  const barHeight = total === 0 ? 3 : Math.max(4, (total / max) * height);
  const style = useAnimatedStyle(() => ({ height: barHeight * progress.value }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.barHit}
      accessibilityRole="button"
      accessibilityLabel={`${session.domain}, ${pluralize(total, 'finding')}`}
      accessibilityState={{ selected }}
    >
      <Animated.View
        style={[
          styles.bar,
          { borderRadius: radii.xs, opacity: selected ? 1 : 0.88, backgroundColor: total === 0 ? colors.success : 'transparent' },
          selected && { borderWidth: 1.5, borderColor: colors.text },
          style,
        ]}
      >
        {total > 0
          ? STACK_ORDER.map((s) => {
              const n = session.findings_by_severity[s] ?? 0;
              return n > 0 ? <View key={s} style={{ flex: n, backgroundColor: colors.severity[s].solid }} /> : null;
            })
          : null}
      </Animated.View>
    </Pressable>
  );
}

/** Findings per run (oldest → newest), stacked by severity. Zero-finding runs show a green stub. */
export function RunTimeline({ sessions, height = 112, onOpen }: Props) {
  const { colors } = useTheme();
  const ordered = useMemo(() => [...sessions].reverse(), [sessions]);
  const max = Math.max(1, ...ordered.map((s) => totalOf(s.findings_by_severity)));
  const [selected, setSelected] = useState<number>(ordered.length - 1);
  const progress = useSharedValue(0);

  useEffect(() => {
    setSelected(ordered.length - 1);
    progress.value = 0;
    progress.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) });
  }, [ordered.length, progress]);

  const current = ordered[selected];
  const first = parseServerDate(ordered[0]?.start_time);
  const last = parseServerDate(ordered[ordered.length - 1]?.start_time);

  return (
    <View>
      <View style={[styles.plot, { height }]}>
        <View style={[styles.gridLine, { top: 0, backgroundColor: colors.chart.grid }]} />
        <View style={[styles.gridLine, { top: height / 2, backgroundColor: colors.chart.grid }]} />
        <Text variant="monoSmall" color="tertiary" style={styles.maxLabel}>
          {max}
        </Text>
        <View style={styles.bars}>
          {ordered.map((s, i) => (
            <Bar
              key={`${s.domain}/${s.session_id}`}
              session={s}
              max={max}
              height={height - 4}
              progress={progress}
              selected={i === selected}
              onPress={() => {
                haptic('selection');
                if (i === selected && onOpen) onOpen(s);
                setSelected(i);
              }}
            />
          ))}
        </View>
        <View style={[styles.baseline, { backgroundColor: colors.borderStrong }]} />
      </View>
      <View style={styles.axis}>
        <Text variant="monoSmall" color="tertiary">
          {first ? first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}
        </Text>
        <Text variant="monoSmall" color="tertiary">
          {last ? last.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}
        </Text>
      </View>
      {current ? (
        <Pressable
          onPress={() => onOpen?.(current)}
          accessibilityRole="button"
          accessibilityLabel={`Open run on ${current.domain}`}
          style={[styles.caption, { borderTopColor: colors.border }]}
        >
          <View style={{ flex: 1 }}>
            <Text variant="calloutMedium" numberOfLines={1}>
              {current.domain}
            </Text>
            <Text variant="secondary" color="secondary">
              {formatDateTime(parseServerDate(current.start_time))}
            </Text>
          </View>
          <Text variant="metricSmall" tabular>
            {totalOf(current.findings_by_severity)}
          </Text>
          <Text variant="secondary" color="secondary">
            findings
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { justifyContent: 'flex-end' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: '100%', paddingLeft: 22, gap: 4 },
  barHit: { flex: 1, height: '100%', justifyContent: 'flex-end', maxWidth: 28 },
  bar: { width: '100%', overflow: 'hidden', flexDirection: 'column' },
  gridLine: { position: 'absolute', left: 22, right: 0, height: 1 },
  baseline: { position: 'absolute', left: 22, right: 0, bottom: 0, height: 1 },
  maxLabel: { position: 'absolute', left: 0, top: -6 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 22, marginTop: 6 },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, marginTop: 14, paddingTop: 12 },
});
