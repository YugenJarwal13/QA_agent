import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, CheckCheck, Trash2 } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ActivityRow } from '@/components/domain/ActivityRow';
import { ConfirmDialog, EmptyState, IconButton, LargeTitle, Notice, Segmented, Text, TopBar, useScrollY } from '@/components/ui';
import { GroupedItem } from '@/components/ui/Grouped';
import { useNow } from '@/hooks/useNow';
import type { RootStackParamList } from '@/navigation/types';
import { openActivityTarget } from '@/screens/home/HomeScreen';
import { useActivity, type ActivityEvent, type ActivityType } from '@/store/activity';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Filter = 'all' | 'runs' | 'findings' | 'ai';

const FILTER_TYPES: Record<Filter, ActivityType[] | null> = {
  all: null,
  runs: ['run_started', 'run_completed', 'run_stopped', 'run_failed'],
  findings: ['critical_findings'],
  ai: ['analysis_completed', 'analysis_failed'],
};

type Item = { kind: 'header'; key: string; title: string } | { kind: 'event'; key: string; event: ActivityEvent; index: number; count: number };

function dayLabel(ts: number): string {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

const AnimatedFlatList = Animated.FlatList<Item>;

export function ActivityScreen() {
  const navigation = useNavigation<Nav>();
  const { colors } = useTheme();
  const { scrollY, onScroll } = useScrollY();
  const baseUrl = useSettings((s) => s.baseUrl);
  const events = useActivity((s) => s.events);
  const markAllRead = useActivity((s) => s.markAllRead);
  const clear = useActivity((s) => s.clear);
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const now = useNow(30000);

  useFocusEffect(useCallback(() => () => markAllRead(), [markAllRead]));

  const items = useMemo<Item[]>(() => {
    const types = FILTER_TYPES[filter];
    const list = events.filter((e) => e.baseUrl === baseUrl && (!types || types.includes(e.type)));
    const groups = new Map<string, ActivityEvent[]>();
    list.forEach((e) => {
      const label = dayLabel(e.at);
      groups.set(label, [...(groups.get(label) ?? []), e]);
    });
    const out: Item[] = [];
    groups.forEach((group, label) => {
      out.push({ kind: 'header', key: `h-${label}`, title: label });
      group.forEach((event, index) => out.push({ kind: 'event', key: event.id, event, index, count: group.length }));
    });
    return out;
  }, [events, filter, baseUrl]);

  const unread = events.some((e) => !e.read);

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        title="Activity"
        scrollY={scrollY}
        actions={
          <>
            <IconButton icon={CheckCheck} accessibilityLabel="Mark all as read" disabled={!unread} onPress={markAllRead} />
            <IconButton icon={Trash2} accessibilityLabel="Clear activity" disabled={!events.length} onPress={() => setConfirmClear(true)} />
          </>
        }
      />
      <AnimatedFlatList
        data={items}
        keyExtractor={(i) => i.key}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <LargeTitle title="Activity" subtitle="Runs, critical findings and AI analysis on this server." />
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'runs', label: 'Runs' },
                { value: 'findings', label: 'Critical' },
                { value: 'ai', label: 'AI' },
              ]}
            />
          </View>
        }
        ListEmptyComponent={
          <EmptyState icon={Bell} title="No activity yet" message="Test runs you start or that finish while the app is open will appear here." />
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Notice message="This is an in-app feed recorded on this device while QA Agent is open. The server doesn't provide push notifications, so nothing is delivered when the app is closed." />
          </View>
        }
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <Text variant="overline" color="tertiary" style={styles.sectionTitle}>
              {item.title}
            </Text>
          ) : (
            <GroupedItem index={item.index} count={item.count}>
              <ActivityRow event={item.event} now={now} onPress={() => openActivityTarget(item.event, navigation)} />
            </GroupedItem>
          )
        }
      />
      <ConfirmDialog
        visible={confirmClear}
        title="Clear activity?"
        message="Removes the activity history stored on this device. Test results on the server are not affected."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          clear();
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  sectionTitle: { marginTop: 24, marginBottom: 10 },
  footer: { marginTop: 28 },
});
