import { CircleCheck, CircleX, Info, TriangleExclamationPoint, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useToast, type Toast } from '@/store/toast';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

const VISIBLE_MS = 5200;

export function ToastHost() {
  const current = useToast((s) => s.current);
  const dismiss = useToast((s) => s.dismiss);
  const [shown, setShown] = useState<Toast | null>(null);
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(-120);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (current) {
      setShown(current);
      y.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });
      const id = current.id;
      timer.current = setTimeout(() => dismiss(id), VISIBLE_MS);
    } else {
      y.value = withTiming(-140, { duration: 200 }, (done) => {
        if (done) scheduleOnRN(setShown, null);
      });
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [current, dismiss, y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  if (!shown) return null;

  const tone = {
    neutral: { icon: Info, color: colors.accent },
    success: { icon: CircleCheck, color: colors.success },
    warning: { icon: TriangleExclamationPoint, color: colors.warning },
    error: { icon: CircleX, color: colors.error },
  }[shown.tone];
  const Icon = tone.icon;

  return (
    <Animated.View pointerEvents="box-none" style={[styles.host, { top: insets.top + 6 }, style]}>
      <View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[
          styles.toast,
          { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderRadius: radii.lg, shadowColor: colors.shadow },
        ]}
      >
        <View style={[styles.accent, { backgroundColor: tone.color }]} />
        <Icon size={18} color={tone.color} />
        <View style={styles.body}>
          <Text variant="calloutMedium" numberOfLines={1}>
            {shown.title}
          </Text>
          {shown.message ? (
            <Text variant="secondary" color="secondary" numberOfLines={2}>
              {shown.message}
            </Text>
          ) : null}
        </View>
        {shown.action ? (
          <Pressable
            onPress={() => {
              shown.action?.onPress();
              dismiss(shown.id);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={shown.action.label}
            style={[styles.action, { backgroundColor: colors.accentSubtle, borderRadius: radii.sm }]}
          >
            <Text variant="buttonSmall" color="accent">
              {shown.action.label}
            </Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => dismiss(shown.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss notification">
          <X size={16} color={colors.textTertiary} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 12, right: 12, zIndex: 100, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
    overflow: 'hidden',
  },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  body: { flex: 1, gap: 1 },
  action: { paddingHorizontal: 10, height: 30, justifyContent: 'center' },
});
