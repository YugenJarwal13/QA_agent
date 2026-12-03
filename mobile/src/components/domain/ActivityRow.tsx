import { CircleCheck, CircleStop, CircleX, Play, Sparkles, TriangleExclamationPoint, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import type { ActivityEvent, ActivityType } from '@/store/activity';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

export function activityVisual(type: ActivityType, colors: ThemeColors): { icon: LucideIcon; fg: string; bg: string } {
  switch (type) {
    case 'run_started':
      return { icon: Play, fg: colors.accentText, bg: colors.accentSubtle };
    case 'run_completed':
      return { icon: CircleCheck, fg: colors.success, bg: colors.successSubtle };
    case 'run_stopped':
      return { icon: CircleStop, fg: colors.textSecondary, bg: colors.surfaceElevated };
    case 'run_failed':
      return { icon: CircleX, fg: colors.error, bg: colors.errorSubtle };
    case 'critical_findings':
      return { icon: TriangleExclamationPoint, fg: colors.severity.critical.fg, bg: colors.severity.critical.bg };
    case 'analysis_completed':
      return { icon: Sparkles, fg: colors.accentText, bg: colors.accentSubtle };
    case 'analysis_failed':
      return { icon: Sparkles, fg: colors.error, bg: colors.errorSubtle };
  }
}

type Props = { event: ActivityEvent; onPress?: () => void; divider?: boolean; now: number };

export function ActivityRow({ event, onPress, divider, now }: Props) {
  const { colors, radii } = useTheme();
  const v = activityVisual(event.type, colors);
  const Icon = v.icon;
  return (
    <PressableScale onPress={onPress} disabled={!onPress} pressedScale={0.99} accessibilityLabel={`${event.title}, ${relativeTime(event.at, now)}`}>
      <View style={[styles.row, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
        <View style={[styles.icon, { backgroundColor: v.bg, borderRadius: radii.sm }]}>
          <Icon size={16} color={v.fg} strokeWidth={2} />
        </View>
        <View style={styles.main}>
          <Text variant="calloutMedium" numberOfLines={2}>
            {event.title}
          </Text>
          {event.detail ? (
            <Text variant="secondary" color="secondary" numberOfLines={2}>
              {event.detail}
            </Text>
          ) : null}
        </View>
        <View style={styles.side}>
          <Text variant="caption" color="tertiary">
            {relativeTime(event.at, now)}
          </Text>
          {!event.read ? <View style={[styles.unread, { backgroundColor: colors.accent }]} /> : null}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'flex-start' },
  icon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, gap: 2, paddingTop: 1 },
  side: { alignItems: 'flex-end', gap: 8, paddingTop: 2 },
  unread: { width: 7, height: 7, borderRadius: 4 },
});
