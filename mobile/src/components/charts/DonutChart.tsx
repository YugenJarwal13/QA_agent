import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import type { Severity } from '@/api/types';
import { useTheme } from '@/theme/ThemeProvider';
import { SEVERITIES, severityLabel } from '@/utils/severity';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  counts: Record<Severity, number>;
  size?: number;
  stroke?: number;
  children?: ReactNode;
};

function Segment({
  r,
  c,
  start,
  length,
  color,
  stroke,
  center,
  progress,
}: {
  r: number;
  c: number;
  start: number;
  length: number;
  color: string;
  stroke: number;
  center: number;
  progress: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => {
    const visible = Math.max(0, Math.min(length, c * progress.value - start));
    return { strokeDasharray: [visible, c] };
  });
  return (
    <AnimatedCircle
      cx={center}
      cy={center}
      r={r}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeDashoffset={-start}
      animatedProps={props}
    />
  );
}

/** Severity distribution ring; segments sweep in clockwise. */
export function DonutChart({ counts, size = 132, stroke = 14, children }: Props) {
  const { colors } = useTheme();
  const total = SEVERITIES.reduce((n, s) => n + counts[s], 0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const center = size / 2;
  const gap = total > 0 && SEVERITIES.filter((s) => counts[s] > 0).length > 1 ? 3 : 0;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });
  }, [total, progress]);

  let cursor = 0;
  const segments = SEVERITIES.map((s) => {
    const raw = total ? (counts[s] / total) * c : 0;
    const seg = { s, start: cursor, length: Math.max(0, raw - gap) };
    cursor += raw;
    return seg;
  });

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={
        total
          ? `Severity distribution: ${SEVERITIES.filter((s) => counts[s]).map((s) => `${counts[s]} ${severityLabel[s]}`).join(', ')}`
          : 'No findings'
      }
    >
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${center}, ${center}`}>
          <Circle cx={center} cy={center} r={r} fill="none" stroke={colors.chart.track} strokeWidth={stroke} />
          {segments.map((seg) =>
            seg.length > 0 ? (
              <Segment
                key={seg.s}
                r={r}
                c={c}
                start={seg.start}
                length={seg.length}
                color={colors.severity[seg.s].solid}
                stroke={stroke}
                center={center}
                progress={progress}
              />
            ) : null,
          )}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
