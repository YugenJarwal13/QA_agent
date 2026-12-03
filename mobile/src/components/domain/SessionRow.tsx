import { StyleSheet, View } from 'react-native';

import type { SessionSummary } from '@/api/types';
import { SeverityBar } from '@/components/charts/SeverityBar';
import { PressableScale, StatusBadge, Text, statusKindForSession } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDuration, parseServerDate, relativeTime } from '@/utils/format';
import { mergeCounts } from '@/utils/severity';
import { displayUrl } from '@/utils/url';

type Props = { session: SessionSummary; onPress: () => void; divider?: boolean; now?: number };

export function SessionRow({ session, onPress, divider, now }: Props) {
  const { colors } = useTheme();
  const counts = mergeCounts([session.findings_by_severity]);
  const started = parseServerDate(session.start_time);
  const target = session.urls[0] ? displayUrl(session.urls[0]) : session.domain;
  const extraUrls = Math.max(0, session.urls.length - 1);

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.99}
      accessibilityLabel={`${target}, ${session.total_findings} findings, ${relativeTime(started, now)}`}
      accessibilityHint="Opens the session report"
    >
      <View style={[styles.row, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
        <View style={styles.main}>
          <View style={styles.titleRow}>
            <Text variant="bodyMedium" numberOfLines={1} style={styles.title}>
              {target}
            </Text>
            {extraUrls > 0 ? (
              <Text variant="caption" color="tertiary">
                +{extraUrls}
              </Text>
            ) : null}
          </View>
          <Text variant="secondary" color="secondary" numberOfLines={1}>
            {relativeTime(started, now)} · {formatDuration(session.duration_seconds)} · {session.pages_tested} page
            {session.pages_tested === 1 ? '' : 's'}
          </Text>
          {session.total_findings > 0 ? (
            <View style={styles.bar}>
              <SeverityBar counts={counts} height={4} legend={false} />
            </View>
          ) : null}
        </View>
        <View style={styles.side}>
          <Text variant="metricSmall" tabular color={session.total_findings ? 'text' : 'tertiary'}>
            {session.total_findings}
          </Text>
          <StatusBadge kind={statusKindForSession(session.status)} />
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  main: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1 },
  bar: { marginTop: 7, maxWidth: 220 },
  side: { alignItems: 'flex-end', gap: 6 },
});
