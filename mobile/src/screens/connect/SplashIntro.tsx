import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LogoMark, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Continues the native splash (same mark, same background) and hands off to
 * the app with a short settle-and-fade.
 */
export function SplashIntro({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const mark = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      exit.value = withTiming(1, { duration: 200 }, (done) => {
        if (done) scheduleOnRN(onDone);
      });
      return;
    }
    mark.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    exit.value = withDelay(
      620,
      withTiming(1, { duration: 300, easing: Easing.in(Easing.quad) }, (done) => {
        if (done) scheduleOnRN(onDone);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const container = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const logo = useAnimatedStyle(() => ({
    transform: [{ scale: 0.92 + mark.value * 0.08 - exit.value * 0.04 }],
  }));
  const wordmark = useAnimatedStyle(() => ({
    opacity: mark.value,
    transform: [{ translateY: (1 - mark.value) * 6 }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.bg }, container]}>
      <Animated.View style={logo}>
        <LogoMark size={96} />
      </Animated.View>
      <Animated.View style={[styles.wordmark, wordmark]}>
        <Text variant="headline">QA Agent</Text>
        <Text variant="secondary" color="secondary">
          Autonomous web quality assurance
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', zIndex: 200 },
  wordmark: { alignItems: 'center', marginTop: 20, gap: 2 },
});
