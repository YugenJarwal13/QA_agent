import { ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { isActiveJob } from '@/api/queries';
import type { Job } from '@/api/types';
import { LinearProgress, PressableScale, StatusBadge, Text, statusKindForJob } from '@/components/ui';
import { expectedPageVisits, useRuns } from '@/store/runs';
import { useTheme } from '@/theme/ThemeProvider';
import { formatClock, parseServerDate, relativeTime } from '@/utils/format';
import { displayUrl } from '@/utils/url';

type Props = { job: Job; onPress: () => void; now: number; divider?: boolean };

export function jobStartTime(job: Job, trackedStart?: number): number | null {
  if (trackedStart) return trackedStart;
  return parseServerDate(job.created_at)?.getTime() ?? null;
}

export function JobRow({ job, onPress, now, divider }: Props) {
  const { colors } = useTheme();
  const run = useRuns((s) => s.runs[job.job_id]);
  const active = isActiveJob(job);
  const target = run?.urls[0] ? displayUrl(run.urls[0]) : job.domain ?? 'Pending target';
  const started = jobStartTime(job, run?.startedAt);
  const expected = expectedPageVisits(run);
  const progress = active && expected ? Math.min(0.95, job.pages_tested / expected) : null;

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.99}
      accessibilityLabel={`${target}, ${job.status}`}
      accessibilityHint={active ? 'Opens live monitoring' : 'Opens run details'}
    >
      <View style={[styles.row, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
        <View style={styles.main}>
          <View style={styles.titleRow}>
            <StatusBadge kind={statusKindForJob(job.status)} />
            <Text variant="monoSmall" color="tertiary">
              {job.job_id}
            </Text>
          </View>
          <Text variant="bodyMedium" numberOfLines={1}>
            {target}
          </Text>
          <Text variant="secondary" color="secondary" numberOfLines={1}>
            {active && started
              ? `${formatClock(now - started)} elapsed`
              : started
                ? relativeTime(started, now)
                : ''}
            {` · ${job.pages_tested} page${job.pages_tested === 1 ? '' : 's'} · ${job.total_findings} finding${job.total_findings === 1 ? '' : 's'}`}
          </Text>
          {job.status === 'failed' && job.error ? (
            <Text variant="secondary" color="error" numberOfLines={2}>
              {job.error}
            </Text>
          ) : null}
          {active ? (
            <View style={styles.progress}>
              <LinearProgress value={job.status === 'queued' ? null : progress} height={3} />
            </View>
          ) : null}
        </View>
        <ChevronRight size={17} color={colors.textTertiary} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  main: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  progress: { marginTop: 8 },
});
