import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FlaskConical, Globe, Plus, Settings, SlidersHorizontal, Zap } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { isActiveJob, useJobs, useRefreshAll, useServerConfig, useSessions } from '@/api/queries';
import type { SessionSummary } from '@/api/types';
import { DonutChart } from '@/components/charts/DonutChart';
import { RunTimeline } from '@/components/charts/RunTimeline';
import { SeverityBar } from '@/components/charts/SeverityBar';
import { ActivityRow } from '@/components/domain/ActivityRow';
import { JobRow } from '@/components/domain/JobRow';
import { SessionRow } from '@/components/domain/SessionRow';
import {
  Button,
  Card,
  ErrorState,
  IconButton,
  LargeTitle,
  ListRow,
  MetricTile,
  PulseDot,
  SectionHeader,
  SkeletonMetrics,
  SkeletonRows,
  Text,
  TopBar,
  useScrollY,
} from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import type { RootStackParamList } from '@/navigation/types';
import { useActivity, type ActivityEvent } from '@/store/activity';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { parseServerDate, pluralize, relativeTime } from '@/utils/format';
import { mergeCounts } from '@/utils/severity';
import { hostOf } from '@/utils/url';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function openActivityTarget(event: ActivityEvent, navigation: Nav) {
  if (event.domain && event.sessionId) navigation.navigate('Session', { domain: event.domain, sessionId: event.sessionId });
  else if (event.jobId) navigation.navigate('Monitor', { jobId: event.jobId });
}

function domainOverview(sessions: SessionSummary[]) {
  const map = new Map<string, { domain: string; runs: number; latest: SessionSummary }>();
  for (const s of sessions) {
    const entry = map.get(s.domain);
    if (entry) entry.runs += 1;
    else map.set(s.domain, { domain: s.domain, runs: 1, latest: s });
  }
  return [...map.values()].sort((a, b) => (b.latest.start_time ?? '').localeCompare(a.latest.start_time ?? ''));
}

export function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const { colors } = useTheme();
  const { scrollY, onScroll } = useScrollY();
  const baseUrl = useSettings((s) => s.baseUrl) ?? '';
  const sessionsQ = useSessions(200);
  const jobsQ = useJobs();
  const serverQ = useServerConfig();
  const refreshAll = useRefreshAll();
  const events = useActivity((s) => s.events);
  const [refreshing, setRefreshing] = useState(false);
  const [typedTitle, setTypedTitle] = useState('');

  useEffect(() => {
    const word = 'Overview';
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setTypedTitle(word.slice(0, i));
      if (i === word.length) clearInterval(timer);
    }, 120);
    return () => clearInterval(timer);
  }, []);

  const activeJobs = useMemo(() => (jobsQ.data ?? []).filter(isActiveJob), [jobsQ.data]);
  const now = useNow(activeJobs.length ? 1000 : 30000);
  const sessions = useMemo(() => sessionsQ.data?.sessions ?? [], [sessionsQ.data]);
  const total = sessionsQ.data?.total ?? 0;

  const stats = useMemo(() => {
    const passed = sessions.filter((s) => s.status === 'passed').length;
    const issues = sessions.filter((s) => s.status === 'issues_found').length;
    const noPages = sessions.filter((s) => s.status === 'no_pages_tested').length;
    const failedJobs = (jobsQ.data ?? []).filter((j) => j.status === 'failed').length;
    const severity = mergeCounts(sessions.map((s) => s.findings_by_severity));
    return { passed, issues, errored: noPages + failedJobs, severity };
  }, [sessions, jobsQ.data]);

  const recentCounts = useMemo(() => mergeCounts(sessions.slice(0, 20).map((s) => s.findings_by_severity)), [sessions]);
  const recentTotal = Object.values(recentCounts).reduce((a, b) => a + b, 0);
  const domains = useMemo(() => domainOverview(sessions).slice(0, 4), [sessions]);
  const serverOnline = serverQ.isSuccess && !serverQ.isError;
  const sampleNote = total > sessions.length ? `latest ${sessions.length} of ${total}` : undefined;
  const openSession = (s: SessionSummary) => navigation.navigate('Session', { domain: s.domain, sessionId: s.session_id });

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  };

  const loading = sessionsQ.isLoading;
  const fatal = sessionsQ.isError && !sessionsQ.data;

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        title="Overview"
        scrollY={scrollY}
        actions={
          <>
            <IconButton icon={Settings} accessibilityLabel="Settings" onPress={() => navigation.navigate('Settings')} />
            <IconButton icon={Plus} variant="accent" size={36} accessibilityLabel="New test" onPress={() => navigation.navigate('NewTest')} />
          </>
        }
      />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textSecondary} colors={[colors.accent]} />}
      >
        <LargeTitle
          title={typedTitle}
          rest={'Overview'.slice(typedTitle.length)}
          align="right"
          subtitle={
            <View style={styles.serverLine}>
              {serverOnline ? <PulseDot color={colors.success} size={6} /> : <View style={[styles.dot, { backgroundColor: serverQ.isError ? colors.error : colors.textTertiary }]} />}
              <Text variant="secondary" color="secondary" numberOfLines={1}>
                {hostOf(baseUrl)}
                {serverQ.data ? ` · pool ${serverQ.data.pool_size}/${serverQ.data.pool_size_max}` : serverQ.isError ? ' · unreachable' : ''}
              </Text>
            </View>
          }
        />

        {fatal ? (
          <Card>
            <ErrorState error={sessionsQ.error} onRetry={() => sessionsQ.refetch()} compact />
            <Button label="Change server" variant="ghost" onPress={() => navigation.navigate('ChangeServer')} />
          </Card>
        ) : (
          <>
            {activeJobs.length > 0 ? (
              <Animated.View entering={FadeInDown.duration(320)}>
                <SectionHeader title={`Running now · ${activeJobs.length}`} style={styles.firstSection} />
                <Card padded={false}>
                  {activeJobs.map((job, i) => (
                    <JobRow key={job.job_id} job={job} now={now} divider={i > 0} onPress={() => navigation.navigate('Monitor', { jobId: job.job_id })} />
                  ))}
                </Card>
              </Animated.View>
            ) : (
              <Animated.View entering={FadeInDown.duration(320)}>
                <Card style={styles.cta}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text variant="section">Start a test</Text>
                    <Text variant="secondary" color="secondary">
                      Describe what to check in plain English, or configure every option.
                    </Text>
                  </View>
                  <View style={styles.ctaButtons}>
                    <Button label="Quick test" icon={Zap} size="sm" onPress={() => navigation.navigate('QuickTest')} style={styles.ctaButton} />
                    <Button
                      label="Developer Studio"
                      icon={SlidersHorizontal}
                      size="sm"
                      variant="secondary"
                      onPress={() => navigation.navigate('Studio')}
                      style={styles.ctaButton}
                    />
                  </View>
                </Card>
              </Animated.View>
            )}

            <SectionHeader title="Testing overview" />
            {loading ? (
              <SkeletonMetrics />
            ) : (
              <Animated.View entering={FadeInDown.duration(320).delay(60)} style={styles.grid}>
                <View style={styles.gridRow}>
                  <MetricTile label="Test runs" value={total + activeJobs.length} caption={activeJobs.length ? `${activeJobs.length} running` : 'all sessions'} onPress={() => navigation.navigate('Tabs', { screen: 'Runs' })} />
                  <MetricTile
                    label="Critical"
                    value={stats.severity.critical}
                    tone={stats.severity.critical ? 'error' : 'default'}
                    caption={sampleNote ?? 'findings'}
                    onPress={() => navigation.navigate('Tabs', { screen: 'Findings', params: { severity: 'critical' } })}
                  />
                </View>
                <View style={styles.gridRow}>
                  <MetricTile label="Passed" value={stats.passed} tone={stats.passed ? 'success' : 'default'} caption="clean" />
                  <MetricTile label="Issues" value={stats.issues} tone={stats.issues ? 'warning' : 'default'} caption="flagged" />
                  <MetricTile label="Errored" value={stats.errored} caption="failed" />
                </View>
              </Animated.View>
            )}

            {sessions.length > 0 ? (
              <Animated.View entering={FadeInDown.duration(320).delay(120)}>
                <SectionHeader title="Findings per run" />
                <Card>
                  <RunTimeline sessions={sessions.slice(0, 16)} onOpen={openSession} />
                </Card>

                <SectionHeader title="Severity mix" />
                <Card style={styles.severityCard}>
                  <DonutChart counts={recentCounts} size={124}>
                    <Text variant="metricSmall" tabular>
                      {recentTotal}
                    </Text>
                    <Text variant="caption" color="secondary">
                      findings
                    </Text>
                  </DonutChart>
                  <View style={styles.severityLegend}>
                    <Text variant="secondary" color="secondary">
                      Across the last {pluralize(Math.min(20, sessions.length), 'run')}
                    </Text>
                    <SeverityBar counts={recentCounts} height={6} />
                  </View>
                </Card>
              </Animated.View>
            ) : null}

            {domains.length > 0 ? (
              <>
                <SectionHeader title="Targets" />
                <Card padded={false}>
                  {domains.map((d, i) => (
                    <ListRow
                      key={d.domain}
                      icon={Globe}
                      title={d.domain}
                      subtitle={`${pluralize(d.runs, 'run')} · last ${relativeTime(parseServerDate(d.latest.start_time), now)}`}
                      right={
                        <Text variant="calloutMedium" tabular color={d.latest.total_findings ? 'text' : 'success'}>
                          {d.latest.total_findings}
                        </Text>
                      }
                      divider={i > 0}
                      onPress={() => openSession(d.latest)}
                    />
                  ))}
                </Card>
              </>
            ) : null}

            <SectionHeader title="Recent sessions" action={sessions.length ? 'View all' : undefined} onAction={() => navigation.navigate('Tabs', { screen: 'Runs' })} />
            {loading ? (
              <SkeletonRows rows={3} />
            ) : sessions.length ? (
              <Card padded={false}>
                {sessions.slice(0, 5).map((s, i) => (
                  <SessionRow key={`${s.domain}/${s.session_id}`} session={s} divider={i > 0} now={now} onPress={() => openSession(s)} />
                ))}
              </Card>
            ) : (
              <Card>
                <View style={styles.emptyRow}>
                  <FlaskConical size={18} color={colors.textTertiary} />
                  <Text variant="callout" color="secondary" style={styles.flex}>
                    No sessions on this server yet. Completed runs appear here.
                  </Text>
                </View>
              </Card>
            )}

            {events.length > 0 ? (
              <>
                <SectionHeader title="Recent activity" action="View all" onAction={() => navigation.navigate('Tabs', { screen: 'Activity' })} />
                <Card padded={false}>
                  {events.slice(0, 4).map((e, i) => (
                    <ActivityRow key={e.id} event={e} now={now} divider={i > 0} onPress={() => openActivityTarget(e, navigation)} />
                  ))}
                </Card>
              </>
            ) : null}
          </>
        )}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  serverLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, justifyContent: 'flex-end' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  firstSection: { marginTop: 0 },
  cta: { gap: 14 },
  ctaButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  ctaButton: { flexGrow: 1, flexBasis: 140 },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
  severityCard: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  severityLegend: { flex: 1, gap: 4 },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
