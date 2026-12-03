import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LayoutList, Plus, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { isActiveJob, useJobs, useRefreshAll, useSessions } from '@/api/queries';
import type { Job, SessionSummary } from '@/api/types';
import { JobRow, jobStartTime } from '@/components/domain/JobRow';
import { SessionRow } from '@/components/domain/SessionRow';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  LargeTitle,
  Segmented,
  SkeletonRows,
  Text,
  TextField,
  TopBar,
  useScrollY,
} from '@/components/ui';
import { GroupedItem } from '@/components/ui/Grouped';
import { useNow } from '@/hooks/useNow';
import type { RootStackParamList } from '@/navigation/types';
import { useRuns } from '@/store/runs';
import { useTheme } from '@/theme/ThemeProvider';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Filter = 'all' | 'active' | 'completed' | 'failed';

type Item =
  | { kind: 'header'; key: string; title: string }
  | { kind: 'job'; key: string; job: Job; index: number; count: number }
  | { kind: 'session'; key: string; session: SessionSummary; index: number; count: number };

const AnimatedFlatList = Animated.FlatList<Item>;

export function RunsScreen() {
  const navigation = useNavigation<Nav>();
  const { colors } = useTheme();
  const { scrollY, onScroll } = useScrollY();
  const [limit, setLimit] = useState(200);
  const sessionsQ = useSessions(limit);
  const jobsQ = useJobs();
  const refreshAll = useRefreshAll();
  const tracked = useRuns((s) => s.runs);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const jobs = useMemo(() => jobsQ.data ?? [], [jobsQ.data]);
  const active = jobs.filter(isActiveJob);
  const now = useNow(active.length ? 1000 : 30000);

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const matchJob = (j: Job) =>
      !q ||
      j.job_id.toLowerCase().includes(q) ||
      (j.domain ?? '').toLowerCase().includes(q) ||
      (tracked[j.job_id]?.urls ?? []).some((u) => u.toLowerCase().includes(q));
    const matchSession = (s: SessionSummary) =>
      !q || s.domain.toLowerCase().includes(q) || s.session_id.toLowerCase().includes(q) || s.urls.some((u) => u.toLowerCase().includes(q));

    const activeJobs = jobs.filter((j) => isActiveJob(j) && matchJob(j));
    const failedJobs = jobs.filter((j) => j.status === 'failed' && matchJob(j));
    const sessions = (sessionsQ.data?.sessions ?? []).filter(matchSession);

    const out: Item[] = [];
    const pushJobs = (title: string, list: Job[]) => {
      if (!list.length) return;
      out.push({ kind: 'header', key: `h-${title}`, title });
      list.forEach((job, index) => out.push({ kind: 'job', key: `j-${job.job_id}`, job, index, count: list.length }));
    };
    const pushSessions = (title: string, list: SessionSummary[]) => {
      if (!list.length) return;
      out.push({ kind: 'header', key: `h-${title}`, title });
      list.forEach((session, index) =>
        out.push({ kind: 'session', key: `s-${session.domain}/${session.session_id}`, session, index, count: list.length }),
      );
    };

    if (filter === 'all' || filter === 'active') pushJobs(`Active · ${activeJobs.length}`, activeJobs);
    if (filter === 'all' || filter === 'failed') {
      const sorted = [...failedJobs].sort(
        (a, b) => (jobStartTime(b, tracked[b.job_id]?.startedAt) ?? 0) - (jobStartTime(a, tracked[a.job_id]?.startedAt) ?? 0),
      );
      pushJobs('Failed jobs', sorted);
    }
    if (filter === 'all' || filter === 'completed') pushSessions(filter === 'all' ? 'Sessions' : 'Completed sessions', sessions.filter((s) => s.status !== 'no_pages_tested' || filter === 'all'));
    if (filter === 'failed') pushSessions('No pages tested', sessions.filter((s) => s.status === 'no_pages_tested'));
    return out;
  }, [jobs, sessionsQ.data, filter, query, tracked]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  };

  const total = sessionsQ.data?.total ?? 0;
  const loaded = sessionsQ.data?.sessions.length ?? 0;
  const canLoadMore = filter !== 'active' && total > loaded;

  const header = (
    <View>
      <LargeTitle title="Test runs" subtitle={sessionsQ.data ? `${total} session${total === 1 ? '' : 's'} on this server` : undefined} />
      <View style={styles.controls}>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'active', label: active.length ? `Active ${active.length}` : 'Active' },
            { value: 'completed', label: 'Completed' },
            { value: 'failed', label: 'Failed' },
          ]}
        />
        <TextField
          icon={Search}
          value={query}
          onChangeText={setQuery}
          placeholder="Search by domain, URL or ID"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>
    </View>
  );

  const empty = sessionsQ.isLoading ? (
    <SkeletonRows rows={5} />
  ) : sessionsQ.isError && !sessionsQ.data ? (
    <ErrorState error={sessionsQ.error} onRetry={() => sessionsQ.refetch()} />
  ) : (
    <EmptyState
      icon={query ? Search : LayoutList}
      title={query ? 'No matching runs' : filter === 'active' ? 'Nothing running' : 'No runs yet'}
      message={query ? 'Try a different domain, URL or ID.' : 'Start a test and it will show up here.'}
      action={!query ? <Button label="New test" icon={Plus} size="sm" onPress={() => navigation.navigate('NewTest')} /> : undefined}
    />
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        title="Test runs"
        scrollY={scrollY}
        actions={<IconButton icon={Plus} variant="accent" size={36} accessibilityLabel="New test" onPress={() => navigation.navigate('NewTest')} />}
      />
      <AnimatedFlatList
        data={items}
        keyExtractor={(item) => item.key}
        onScroll={onScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        initialNumToRender={14}
        windowSize={9}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textSecondary} colors={[colors.accent]} />}
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return (
              <Text variant="overline" color="tertiary" style={styles.sectionTitle}>
                {item.title}
              </Text>
            );
          }
          if (item.kind === 'job') {
            return (
              <GroupedItem index={item.index} count={item.count}>
                <JobRow job={item.job} now={now} onPress={() => navigation.navigate('Monitor', { jobId: item.job.job_id })} />
              </GroupedItem>
            );
          }
          return (
            <GroupedItem index={item.index} count={item.count}>
              <SessionRow
                session={item.session}
                now={now}
                onPress={() => navigation.navigate('Session', { domain: item.session.domain, sessionId: item.session.session_id })}
              />
            </GroupedItem>
          );
        }}
        ListFooterComponent={
          canLoadMore ? (
            <View style={styles.footer}>
              <Text variant="secondary" color="tertiary">
                Showing {loaded} of {total}
              </Text>
              <Button label="Load more" variant="secondary" size="sm" loading={sessionsQ.isFetching} onPress={() => setLimit((l) => l + 200)} />
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  controls: { gap: 12, marginBottom: 4 },
  sectionTitle: { marginTop: 24, marginBottom: 10 },
  footer: { alignItems: 'center', gap: 10, paddingVertical: 24 },
});
