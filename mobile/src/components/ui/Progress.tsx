import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type RingProps = {
  /** 0..1, or null for indeterminate. */
  value: number | null;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
};

export function ProgressRing({ value, size = 112, stroke = 8, color, children }: RingProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const progress = useSharedValue(value ?? 0.22);
  const spin = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(value ?? 0.22, { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [value, progress]);

  useEffect(() => {
    if (value !== null || reduced) {
      cancelAnimation(spin);
      spin.value = 0;
      return;
    }
    spin.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(spin);
  }, [value, reduced, spin]);

  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: c * (1 - progress.value) }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360 - 90}deg` }] }));

  return (
    <View style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityValue={value !== null ? { min: 0, max: 100, now: Math.round(value * 100) } : undefined}>
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.chart.track} strokeWidth={stroke} fill="none" />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color ?? colors.accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c} ${c}`}
            animatedProps={arcProps}
          />
        </Svg>
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

export function LinearProgress({ value, color, height = 4 }: { value: number | null; color?: string; height?: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const fill = useSharedValue(value ?? 0);
  const slide = useSharedValue(0);

  useEffect(() => {
    if (value !== null) fill.value = withTiming(value, { duration: 500, easing: Easing.out(Easing.cubic) });
  }, [value, fill]);

  useEffect(() => {
    if (value !== null || reduced) {
      cancelAnimation(slide);
      return;
    }
    slide.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(slide);
  }, [value, reduced, slide]);

  const fillStyle = useAnimatedStyle(() =>
    value === null
      ? { width: width * 0.32, transform: [{ translateX: -width * 0.32 + slide.value * width * 1.32 }] }
      : { width: width * fill.value, transform: [{ translateX: 0 }] },
  );

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: height, backgroundColor: colors.chart.track, overflow: 'hidden' }}
    >
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color ?? colors.accent }, fillStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
