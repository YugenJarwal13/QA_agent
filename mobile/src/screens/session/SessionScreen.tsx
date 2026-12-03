import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FileQuestion, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { pageUrls } from '@/api/endpoints';
import { useSession } from '@/api/queries';
import {
  EmptyState,
  ErrorState,
  IconButton,
  Segmented,
  Skeleton,
  SkeletonMetrics,
  StatusBadge,
  Text,
  TopBar,
  statusKindForSession,
  useScrollY,
} from '@/components/ui';
import type { RootStackParamList, SessionTab } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDateTime, formatDuration, parseServerDate } from '@/utils/format';
import { AITab } from './AIAnalysis';
import { FindingsTab, MediaTab, OverviewTab, PagesTab } from './SessionTabs';

type Props = NativeStackScreenProps<RootStackParamList, 'Session'>;

export function SessionScreen({ route }: Props) {
  const { domain, sessionId } = route.params;
  const { colors } = useTheme();
  const { scrollY, onScroll } = useScrollY();
  const q = useSession(domain, sessionId);
  const [tab, setTab] = useState<SessionTab>(route.params.tab ?? 'overview');
  const [refreshing, setRefreshing] = useState(false);
  const session = q.data;

  const share = () => {
    if (!session) return;
    const lines = [
      `QA Agent report · ${session.domain}`,
      `${session.total_findings} findings across ${session.pages_tested} pages (${formatDuration(session.duration_seconds)})`,
    ];
    if (session.summary?.executive_summary) lines.push('', session.summary.executive_summary);
    lines.push('', pageUrls.aiReport(domain, sessionId));
    Share.share({ message: lines.join('\n') }).catch(() => undefined);
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        back
        title={domain}
        scrollY={scrollY}
        threshold={60}
        actions={session ? <IconButton icon={Share2} accessibilityLabel="Share report" onPress={share} /> : undefined}
      />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await q.refetch().finally(() => setRefreshing(false));
            }}
            tintColor={colors.textSecondary}
            colors={[colors.accent]}
          />
        }
      >
        {q.isLoading ? (
          <View style={styles.loading}>
            <Skeleton width={110} height={22} />
            <Skeleton width="70%" height={28} />
            <Skeleton width="45%" height={14} />
            <View style={{ marginTop: 18 }}>
              <SkeletonMetrics />
            </View>
            <Skeleton width="100%" height={160} radius={14} />
          </View>
        ) : !session ? (
          q.error && (q.error as { isNotFound?: boolean }).isNotFound ? (
            <EmptyState icon={FileQuestion} title="Session not found" message="It may have been deleted from the server's output folder." />
          ) : (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          )
        ) : (
          <>
            <Animated.View entering={FadeInDown.duration(280)} style={styles.hero}>
              <StatusBadge kind={statusKindForSession(session.status)} />
              <Text variant="display" numberOfLines={2} style={styles.domain}>
                {session.domain}
              </Text>
              <Text variant="secondary" color="secondary">
                {formatDateTime(parseServerDate(session.start_time))} · {formatDuration(session.duration_seconds)} · {session.session_id}
              </Text>
            </Animated.View>

            <View style={styles.tabs}>
              <Segmented
                size="sm"
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'overview', label: 'Summary' },
                  { value: 'findings', label: 'Findings' },
                  { value: 'pages', label: 'Pages' },
                  { value: 'media', label: 'Media' },
                  { value: 'ai', label: 'AI' },
                ]}
              />
            </View>

            <Animated.View key={tab} entering={FadeIn.duration(200)}>
              {tab === 'overview' ? <OverviewTab session={session} /> : null}
              {tab === 'findings' ? <FindingsTab session={session} /> : null}
              {tab === 'pages' ? <PagesTab session={session} /> : null}
              {tab === 'media' ? <MediaTab session={session} /> : null}
              {tab === 'ai' ? <AITab session={session} /> : null}
            </Animated.View>
          </>
        )}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  loading: { gap: 12, paddingTop: 8 },
  hero: { gap: 6, paddingTop: 4 },
  domain: { marginTop: 6 },
  tabs: { marginTop: 22, marginBottom: 18 },
});
