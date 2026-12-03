import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  Extrapolation,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './IconButton';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export function useScrollY() {
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  return { scrollY, onScroll };
}

type TopBarProps = {
  title?: string;
  scrollY?: SharedValue<number>;
  /** Scroll offset after which the compact title fades in. */
  threshold?: number;
  back?: boolean;
  onBack?: () => void;
  actions?: ReactNode;
  alwaysShowTitle?: boolean;
};

export function TopBar({ title, scrollY, threshold = 36, back, onBack, actions, alwaysShowTitle }: TopBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const fallback = useSharedValue(alwaysShowTitle ? 100 : 0);
  const y = scrollY ?? fallback;

  const titleStyle = useAnimatedStyle(() => ({
    opacity: alwaysShowTitle ? 1 : interpolate(y.value, [threshold, threshold + 18], [0, 1], Extrapolation.CLAMP),
  }));
  const borderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [threshold - 10, threshold + 18], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: colors.bg, zIndex: 10 }}>
      <View style={styles.bar}>
        <View style={styles.side}>
          {back ? (
            <IconButton
              icon={ArrowLeft}
              accessibilityLabel="Go back"
              onPress={onBack ?? (() => navigation.goBack())}
            />
          ) : null}
        </View>
        <Animated.View style={[styles.titleWrap, titleStyle]} pointerEvents="none">
          {title ? (
            <Text variant="section" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
        </Animated.View>
        <View style={[styles.side, styles.actions]}>{actions}</View>
      </View>
      <Animated.View style={[styles.hairline, { backgroundColor: colors.border }, borderStyle]} />
    </View>
  );
}

export function LargeTitle({ title, subtitle, right, align = 'left', rest }: { title: string; subtitle?: ReactNode; right?: ReactNode; align?: 'left' | 'right'; rest?: string }) {
  return (
    <View style={styles.largeTitle}>
      <View style={{ flex: 1 }}>
        <Text variant="display" accessibilityRole="header" style={{ textAlign: align }}>
          {title}
          {rest ? <Text variant="display" style={{ color: 'transparent' }}>{rest}</Text> : null}
        </Text>
        {typeof subtitle === 'string' ? (
          <Text variant="callout" color="secondary" style={{ marginTop: 4 }}>
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>
      {right}
    </View>
  );
}

export function SectionHeader({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <Text variant="overline" color="tertiary" accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button" accessibilityLabel={action}>
          <Text variant="secondaryMedium" color="accent">
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  divider?: boolean;
  mono?: boolean;
  destructive?: boolean;
  accessibilityHint?: string;
  /** Drop horizontal padding when the row sits inside an already padded card. */
  flush?: boolean;
};

export function ListRow({
  title,
  subtitle,
  icon: Icon,
  iconColor,
  iconBg,
  right,
  onPress,
  chevron = !!onPress,
  divider,
  mono,
  destructive,
  accessibilityHint,
  flush,
}: ListRowProps) {
  const { colors, radii } = useTheme();
  const content = (
    <View style={[styles.row, flush && styles.flush, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
      {Icon ? (
        <View style={[styles.rowIcon, { backgroundColor: iconBg ?? colors.surfaceElevated, borderRadius: radii.sm }]}>
          <Icon size={16} color={iconColor ?? (destructive ? colors.error : colors.textSecondary)} strokeWidth={1.9} />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text variant={mono ? 'monoMedium' : 'bodyMedium'} color={destructive ? 'error' : 'text'} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="secondary" color="secondary" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {chevron ? <ChevronRight size={17} color={colors.textTertiary} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.99}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
    >
      {content}
    </PressableScale>
  );
}

export function KeyValue({ label, value, mono, divider, selectable }: { label: string; value: ReactNode; mono?: boolean; divider?: boolean; selectable?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.kv, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
      <Text variant="callout" color="secondary" style={styles.kvLabel}>
        {label}
      </Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text variant={mono ? 'mono' : 'calloutMedium'} style={styles.kvValue} selectable={selectable} numberOfLines={3}>
          {value}
        </Text>
      ) : (
        <View style={styles.kvNode}>{value}</View>
      )}
    </View>
  );
}

type MetricProps = {
  label: string;
  value: string | number;
  caption?: string;
  tone?: 'default' | 'success' | 'warning' | 'error' | 'accent';
  onPress?: () => void;
};

export function MetricTile({ label, value, caption, tone = 'default', onPress }: MetricProps) {
  const { colors, radii } = useTheme();
  const valueColor = {
    default: colors.text,
    success: colors.success,
    warning: colors.warning,
    error: colors.error,
    accent: colors.accentText,
  }[tone];
  const body = (
    <>
      <Text variant="overline" color="tertiary" numberOfLines={1}>
        {label}
      </Text>
      <Text
        variant={String(value).length > 5 ? 'metricSmall' : 'metric'}
        color={valueColor}
        style={{ marginTop: 8 }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      {caption ? (
        <Text variant="caption" color="secondary" numberOfLines={1} style={{ marginTop: 2 }}>
          {caption}
        </Text>
      ) : null}
    </>
  );
  const style = [styles.metric, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg }];
  return onPress ? (
    <PressableScale onPress={onPress} style={style} accessibilityLabel={`${label}: ${value}`} pressedScale={0.97}>
      {body}
    </PressableScale>
  ) : (
    <View style={style} accessibilityLabel={`${label}: ${value}`}>
      {body}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.border, marginLeft: inset }} />;
}

const styles = StyleSheet.create({
  bar: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  side: { minWidth: 88, flexDirection: 'row', alignItems: 'center' },
  actions: { justifyContent: 'flex-end', gap: 4 },
  titleWrap: { flex: 1, alignItems: 'center' },
  hairline: { height: 1 },
  largeTitle: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingTop: 4, paddingBottom: 20 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, marginTop: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, minHeight: 56 },
  flush: { paddingHorizontal: 0 },
  rowIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  kv: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 11, gap: 16 },
  kvLabel: { width: 112 },
  kvValue: { flex: 1, textAlign: 'right' },
  kvNode: { flex: 1, alignItems: 'flex-end' },
  metric: { flex: 1, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 13, minWidth: 0 },
});
