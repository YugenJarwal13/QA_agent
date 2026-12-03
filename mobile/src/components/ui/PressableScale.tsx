import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
  pressedOpacity?: number;
};

/** Pressable with a subtle, UI-thread scale/opacity response. */
export function PressableScale({
  style,
  pressedScale = 0.975,
  pressedOpacity = 0.9,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const progress = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - (1 - pressedScale) * progress.value }],
    opacity: 1 - (1 - pressedOpacity) * progress.value,
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={(e) => {
        progress.value = withTiming(1, { duration: 90 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        progress.value = withTiming(0, { duration: 160 });
        onPressOut?.(e);
      }}
      style={[style, animated]}
      {...rest}
    />
  );
}
