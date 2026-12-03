import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Check, CircleStop, FileText, ImageIcon, LayoutList, RefreshCw, WifiOff } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError, serverUrl } from '@/api/client';
import { isTerminal, type RunStage, type StreamPhase } from '@/api/jobEvents';
import { useJobs, useStopJob } from '@/api/queries';
import { SeverityBar } from '@/components/charts/SeverityBar';
import { jobStartTime } from '@/components/domain/JobRow';
import { ScreenshotThumb } from '@/components/domain/ScreenshotThumb';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  MetricTile,
  Notice,
  ProgressRing,
  PulseDot,
  Segmented,
  SeverityBadge,
  StatusBadge,
  Text,
  TopBar,
  type StatusKind,
} from '@/components/ui';
import { useJobStream } from '@/hooks/useJobStream';
import { useNow } from '@/hooks/useNow';
import type { RootStackParamList } from '@/navigation/types';
import { expectedPageVisits, useRuns } from '@/store/runs';
import { useSettings } from '@/store/settings';
import { setViewingJob, toast } from '@/store/toast';
import { useTheme } from '@/theme/ThemeProvider';
import { formatClock, humanize, pluralize } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { displayUrl, pathOf } from '@/utils/url';
import { LiveTerminal } from './LiveTerminal';

type Props = NativeStackScreenProps<RootStackParamList, 'Monitor'>;
type Tab = 'log' | 'findings' | 'media';

const PHASE_STATUS: Record<StreamPhase, { kind: StatusKind; label: string }> = {
  connecting: { kind: 'queued', label: 'Connecting' },
  live: { kind: 'running', label: 'Live' },
  reconnecting: { kind: 'queued', label: 'Reconnecting' },
  paused: { kind: 'queued', label: 'Paused' },
  completed: { kind: 'passed', label: 'Completed' },
  stopped: { kind: 'stopped', label: 'Stopped' },
  failed: { kind: 'failed', label: 'Failed' },
  lost: { kind: 'neutral', label: 'Unavailable' },
};

const STAGE_ORDER: RunStage[] = ['starting', 'planning', 'testing', 'reporting', 'done'];
const STAGE_LABEL: Record<RunStage, string> = {
  starting: 'Starting browser',
  planning: 'AI test planning',
  testing: 'Testing pages',
  reporting: 'Writing reports',
  done: 'Finished',
};

function StageList({ stage, withPlanning, failed }: { stage: RunStage; withPlanning: boolean; failed: boolean }) {
  const { colors } = useTheme();
  const stages = STAGE_ORDER.filter((s) => s !== 'planning' || withPlanning);
  const currentIndex = stages.indexOf(stage);
  return (
    <View style={styles.stages} accessibilityLabel={`Stage: ${STAGE_LABEL[stage]}`}>
      {stages.map((s, i) => {
        const done = i < currentIndex || (s === 'done' && stage === 'done');
        const active = i === currentIndex && stage !== 'done';
        const color = failed && active ? colors.error : done ? colors.success : active ? colors.accent : colors.borderStrong;
        return (
          <View key={s} style={styles.stageRow}>
            <View style={[styles.stageDot, { borderColor: color, backgroundColor: done ? color : 'transparent' }]}>
              {done ? <Check size={9} color={colors.surface} strokeWidth={3.5} /> : active ? <PulseDot color={color} size={6} /> : null}
            </View>
            <Text variant={active ? 'secondaryMedium' : 'secondary'} color={active ? 'text' : done ? 'secondary' : 'tertiary'}>
              {STAGE_LABEL[s]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function MonitorScreen({ route, navigation }: Props) {
  const { jobId } = route.params;
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: screenH, width: screenW } = useWindowDimensions();
  const stream = useJobStream(jobId);
  const run = useRuns((s) => s.runs[jobId]);
  const jobsQ = useJobs();
  const job = jobsQ.data?.find((j) => j.job_id === jobId);
  const stop = useStopJob();
  const autoOpen = useSettings((s) => s.autoOpenSession);
  const [tab, setTab] = useState<Tab>('log');
  const [confirmStop, setConfirmStop] = useState(false);
  const [stopRequested, setStopRequested] = useState(false);
  const firstSeen = useRef(Date.now());
  const [endedAt, setEndedAt] = useState<number | null>(null);

  const terminal = isTerminal(stream.phase);
  const now = useNow(1000, !terminal);
  const startedAt = (job ? jobStartTime(job, run?.startedAt) : run?.startedAt) ?? firstSeen.current;

  useFocusEffect(
    useCallback(() => {
      setViewingJob(jobId);
      return () => setViewingJob(null);
    }, [jobId]),
  );

  useEffect(() => {
    if (!terminal || endedAt) return;
    setEndedAt(Date.now());
    if (stream.phase === 'completed') haptic('success');
    else if (stream.phase === 'failed') haptic('error');
    if (stream.phase === 'completed' && autoOpen && stream.result?.session_id) {
      const { domain, session_id } = stream.result;
      const t = setTimeout(() => navigation.replace('Session', { domain, sessionId: session_id }), 1200);
      return () => clearTimeout(t);
    }
  }, [terminal, endedAt, stream.phase, stream.result, autoOpen, navigation]);

  const expected = expectedPageVisits(run);
  const progress = terminal ? 1 : expected ? Math.min(0.97, stream.pageVisits / expected) : null;
  const ringColor =
    stream.phase === 'failed' ? colors.error : stream.phase === 'stopped' || stream.phase === 'lost' ? colors.textTertiary : undefined;
  const elapsed = (endedAt ?? now) - startedAt;
  const status = PHASE_STATUS[stream.phase];
  const target = run?.urls[0] ? displayUrl(run.urls[0]) : stream.currentUrl ? displayUrl(stream.currentUrl) : job?.domain ?? 'Connecting…';
  const highCount = stream.severityCounts.critical + stream.severityCounts.high;
  const withPlanning = !!run?.instructions || stream.stage === 'planning';
  const terminalHeight = Math.max(300, Math.min(560, screenH * 0.5));
  const thumbW = Math.floor((Math.min(screenW, 720) - 40 - 10) / 2);
  const screenshotUrls = useMemo(() => stream.screenshots.map((s) => serverUrl(s.url)), [stream.screenshots]);

  const connectionNote =
    stream.phase === 'reconnecting'
      ? `Connection lost. Retrying (attempt ${stream.reconnectAttempt}). Events are replayed without duplicates.`
      : stream.phase === 'paused'
        ? 'Paused while the app is in the background. The run continues on the server.'
        : null;

  const doStop = async () => {
    try {
      await stop.mutateAsync(jobId);
      setStopRequested(true);
      haptic('warning');
      toast({ tone: 'warning', title: 'Stopping run', message: 'The agent stops after the current step and writes a partial report.' });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : (e as Error).message;
      toast({ tone: 'error', title: "Couldn't stop the run", message: msg });
    } finally {
      setConfirmStop(false);
    }
  };

  const openSession = () => {
    if (stream.result?.session_id) navigation.replace('Session', { domain: stream.result.domain, sessionId: stream.result.session_id });
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar back title="Live run" alwaysShowTitle />
      <ScrollView contentContainerStyle={styles.content} nestedScrollEnabled>
        <Animated.View entering={FadeInDown.duration(300)}>
          <Card style={styles.hero}>
            <View style={styles.heroTop}>
              <StatusBadge kind={stopRequested && !terminal ? 'stopped' : status.kind} label={stopRequested && !terminal ? 'Stopping' : status.label} />
              <Text variant="monoSmall" color="tertiary">
                {jobId}
              </Text>
            </View>
            <Text variant="headline" numberOfLines={2} style={styles.target}>
              {target}
            </Text>
            {run && run.urls.length > 1 ? (
              <Text variant="secondary" color="secondary">
                +{run.urls.length - 1} more URL{run.urls.length > 2 ? 's' : ''} · {run.browsers.join(', ')}
              </Text>
            ) : null}

            <View style={styles.heroBody}>
              <ProgressRing value={progress} size={112} stroke={7} color={ringColor}>
                <Text variant="metricSmall" tabular>
                  {stream.pageVisits}
                  {expected ? (
                    <Text variant="secondary" color="tertiary">
                      /{expected}
                    </Text>
                  ) : null}
                </Text>
                <Text variant="caption" color="secondary">
                  {stream.pageVisits === 1 ? 'page' : 'pages'}
                </Text>
              </ProgressRing>
              <View style={styles.heroSide}>
                <Text variant="overline" color="tertiary">
                  Elapsed
                </Text>
                <Text variant="metric" tabular accessibilityLabel={`Elapsed ${formatClock(elapsed)}`}>
                  {formatClock(elapsed)}
                </Text>
                <StageList stage={stream.stage} withPlanning={withPlanning} failed={stream.phase === 'failed'} />
              </View>
            </View>

            {!terminal && stream.currentUrl ? (
              <View style={[styles.now, { backgroundColor: colors.surfaceElevated, borderRadius: radii.md }]}>
                <Text variant="caption" color="tertiary">
                  Now testing
                </Text>
                <Text variant="mono" numberOfLines={1}>
                  {pathOf(stream.currentUrl)}
                </Text>
                {stream.currentCategory ? (
                  <Text variant="secondaryMedium" color="accent">
                    {humanize(stream.currentCategory)}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </Card>
        </Animated.View>

        {connectionNote ? (
          <Animated.View entering={FadeIn} style={styles.block}>
            <Notice tone={stream.phase === 'reconnecting' ? 'warning' : 'info'} message={connectionNote} />
          </Animated.View>
        ) : null}

        {stream.phase === 'completed' || stream.phase === 'stopped' ? (
          <Animated.View entering={FadeInDown.duration(300)} style={styles.block}>
            <Card tone="elevated" style={styles.result}>
              <Text variant="headline">{stream.phase === 'completed' ? 'Run completed' : 'Run stopped'}</Text>
              <Text variant="callout" color="secondary">
                {pluralize(stream.result?.total_findings ?? 0, 'finding')} across {pluralize(stream.pageVisits, 'page')} in {formatClock(elapsed)}.
                {autoOpen && stream.phase === 'completed' ? ' Opening the report…' : ''}
              </Text>
              {stream.result?.session_id ? <Button label="Open report" icon={FileText} onPress={openSession} /> : null}
            </Card>
          </Animated.View>
        ) : null}
        {stream.phase === 'failed' ? (
          <View style={styles.block}>
            <Notice tone="error" title="The run failed" message={stream.error ?? 'Unknown error'} />
          </View>
        ) : null}
        {stream.phase === 'lost' ? (
          <View style={styles.block}>
            <Notice
              tone="warning"
              title="Live data unavailable"
              message={stream.error ?? 'The server no longer has this job.'}
              action={<Button label="View test runs" size="sm" variant="secondary" icon={LayoutList} onPress={() => navigation.navigate('Tabs', { screen: 'Runs' })} />}
            />
          </View>
        ) : null}

        <View style={[styles.metrics, styles.block]}>
          <MetricTile label="Findings" value={stream.findings.length} caption={stream.inFinalReport ? 'live count' : 'so far'} />
          <MetricTile label="High+" value={highCount} tone={highCount ? 'error' : 'default'} caption="severity" />
          <MetricTile label="Images" value={stream.screenshots.length} caption="captured" />
        </View>
        {stream.findings.length > 0 ? (
          <View style={styles.block}>
            <SeverityBar counts={stream.severityCounts} height={6} />
          </View>
        ) : null}

        <View style={styles.tabs}>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'log', label: 'Live log' },
              { value: 'findings', label: `Findings ${stream.findings.length || ''}`.trim() },
              { value: 'media', label: `Screenshots ${stream.screenshots.length || ''}`.trim() },
            ]}
          />
        </View>

        {tab === 'log' ? <LiveTerminal logs={stream.logs} totalLogs={stream.totalLogs} height={terminalHeight} live={!terminal} /> : null}

        {tab === 'findings' ? (
          stream.findings.length ? (
            <Card padded={false}>
              {stream.findings.slice(0, 200).map((f, i) => (
                <View key={f.id} style={[styles.findingRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                  <SeverityBadge severity={f.severity} compact />
                  <Text variant="callout" style={styles.flex} numberOfLines={3}>
                    {f.title}
                  </Text>
                </View>
              ))}
              {stream.phase === 'completed' && stream.result?.session_id ? (
                <View style={[styles.findingFooter, { borderTopColor: colors.border }]}>
                  <Text variant="secondary" color="secondary" style={styles.flex}>
                    The report has full details, evidence and recommendations.
                  </Text>
                  <Button label="Open" size="sm" variant="subtle" onPress={openSession} />
                </View>
              ) : null}
            </Card>
          ) : (
            <Card>
              <EmptyState compact icon={Check} title="No findings yet" message={terminal ? 'No findings were reported during this run.' : 'Findings appear here the moment a tester reports them.'} />
            </Card>
          )
        ) : null}

        {tab === 'media' ? (
          stream.screenshots.length ? (
            <View style={styles.grid}>
              {stream.screenshots.map((s, i) => (
                <ScreenshotThumb
                  key={s.id}
                  uri={screenshotUrls[i] as string}
                  label={s.timestamp || s.filename}
                  width={thumbW}
                  onPress={() => navigation.navigate('ScreenshotViewer', { urls: screenshotUrls, index: i, title: 'Live screenshots' })}
                />
              ))}
            </View>
          ) : (
            <Card>
              <EmptyState compact icon={ImageIcon} title="No screenshots yet" message="Screenshots captured on errors appear here." />
            </Card>
          )
        ) : null}
      </ScrollView>

      {!terminal ? (
        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 12) }]}>
          {stream.phase === 'reconnecting' ? (
            <View style={styles.footerNote}>
              <WifiOff size={14} color={colors.warning} />
              <Text variant="secondary" color="warning">
                Reconnecting…
              </Text>
            </View>
          ) : null}
          <Button
            label={stopRequested ? 'Stopping…' : 'Stop run'}
            icon={stopRequested ? RefreshCw : CircleStop}
            variant="danger"
            disabled={stopRequested}
            onPress={() => setConfirmStop(true)}
            style={styles.flex}
          />
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirmStop && !terminal}
        title="Stop this run?"
        message="The agent finishes its current step, then writes a partial report with the findings collected so far."
        confirmLabel="Stop run"
        destructive
        loading={stop.isPending}
        onConfirm={doStop}
        onCancel={() => setConfirmStop(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 32, paddingTop: 4, maxWidth: 720, width: '100%', alignSelf: 'center' },
  hero: { gap: 6 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  target: { marginTop: 8 },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 14 },
  heroSide: { flex: 1, gap: 2 },
  stages: { marginTop: 10, gap: 6 },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stageDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  now: { marginTop: 14, padding: 12, gap: 2 },
  block: { marginTop: 14 },
  result: { gap: 10 },
  metrics: { flexDirection: 'row', gap: 10 },
  tabs: { marginTop: 22, marginBottom: 12 },
  findingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  findingFooter: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  footerNote: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
