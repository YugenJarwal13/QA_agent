import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ListFilter, Search, SlidersHorizontal, CircleCheck } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useRecentFindings, useRefreshAll, useSessions, type FindingRef } from '@/api/queries';
import type { Severity } from '@/api/types';
import { OptionRow } from '@/components/form/FormControls';
import { FindingRow } from '@/components/domain/FindingRow';
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  LargeTitle,
  LinearProgress,
  Segmented,
  SectionHeader,
  SkeletonRows,
  Text,
  TextField,
  TopBar,
  useScrollY,
} from '@/components/ui';
import { GroupedItem } from '@/components/ui/Grouped';
import type { RootStackParamList, TabParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeProvider';
import { categoryLabel } from '@/utils/categories';
import { SEVERITIES, asSeverity, severityLabel, severityRank } from '@/utils/severity';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Scope = '5' | '10' | '25';
type Sort = 'severity' | 'recent';

const AnimatedFlatList = Animated.FlatList<FindingRef>;

export function FindingsScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteProp<TabParamList, 'Findings'>>();
  const { colors } = useTheme();
  const { scrollY, onScroll } = useScrollY();
  const sessionsQ = useSessions(200);
  const refreshAll = useRefreshAll();
  const [scope, setScope] = useState<Scope>('10');
  const recent = useRecentFindings(sessionsQ.data?.sessions, Number(scope));
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('severity');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const s = route.params?.severity;
    if (s) setSeverity(asSeverity(s));
  }, [route.params?.severity]);

  const facets = useMemo(() => {
    const sev: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    const cat = new Map<string, number>();
    const dom = new Map<string, number>();
    for (const r of recent.findings) {
      sev[asSeverity(r.finding.severity)] += 1;
      cat.set(r.finding.category, (cat.get(r.finding.category) ?? 0) + 1);
      dom.set(r.session.domain, (dom.get(r.session.domain) ?? 0) + 1);
    }
    return {
      severity: sev,
      categories: [...cat.entries()].sort((a, b) => b[1] - a[1]),
      domains: [...dom.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [recent.findings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = recent.findings.filter((r) => {
      const f = r.finding;
      if (severity && asSeverity(f.severity) !== severity) return false;
      if (categories.length && !categories.includes(f.category)) return false;
      if (domains.length && !domains.includes(r.session.domain)) return false;
      if (q && !`${f.title} ${f.description} ${f.url} ${f.tool}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return list.sort((a, b) => {
      if (sort === 'severity') {
        const d = severityRank(a.finding.severity) - severityRank(b.finding.severity);
        if (d) return d;
      }
      return (b.session.start_time ?? '').localeCompare(a.session.start_time ?? '');
    });
  }, [recent.findings, severity, categories, domains, query, sort]);

  const activeFilters = categories.length + domains.length;
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll();
      await recent.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const loadingReports = recent.totalSessions > 0 && recent.loadedSessions < recent.totalSessions;

  const header = (
    <View>
      <LargeTitle title="Findings" subtitle={`From the latest ${recent.totalSessions || Number(scope)} runs`} />
      <View style={styles.controls}>
        <Segmented
          value={scope}
          onChange={setScope}
          options={[
            { value: '5', label: 'Last 5 runs' },
            { value: '10', label: 'Last 10' },
            { value: '25', label: 'Last 25' },
          ]}
        />
        <View style={styles.searchRow}>
          <View style={styles.flex}>
            <TextField icon={Search} value={query} onChangeText={setQuery} placeholder="Search title, URL, tool" autoCapitalize="none" autoCorrect={false} returnKeyType="search" />
          </View>
          <IconButton icon={SlidersHorizontal} variant="filled" size={48} accessibilityLabel={`Filters${activeFilters ? `, ${activeFilters} active` : ''}`} badge={activeFilters > 0} onPress={() => setFiltersOpen(true)} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
          <Chip label="All" selected={severity === null} count={recent.findings.length} onPress={() => setSeverity(null)} />
          {SEVERITIES.map((s) => (
            <Chip
              key={s}
              label={severityLabel[s]}
              dotColor={colors.severity[s].solid}
              count={facets.severity[s]}
              selected={severity === s}
              onPress={() => setSeverity(severity === s ? null : s)}
            />
          ))}
        </ScrollView>
        {loadingReports ? (
          <View style={styles.loading}>
            <LinearProgress value={recent.loadedSessions / recent.totalSessions} height={3} />
            <Text variant="caption" color="tertiary">
              Loaded {recent.loadedSessions} of {recent.totalSessions} reports
            </Text>
          </View>
        ) : null}
        {recent.errorCount > 0 ? (
          <Text variant="caption" color="warning">
            {recent.errorCount} report{recent.errorCount === 1 ? '' : 's'} couldn't be loaded.
          </Text>
        ) : null}
        <View style={styles.resultRow}>
          <Text variant="secondary" color="secondary">
            {filtered.length} result{filtered.length === 1 ? '' : 's'}
          </Text>
          <Chip label={sort === 'severity' ? 'Sorted by severity' : 'Sorted by newest'} onPress={() => setSort(sort === 'severity' ? 'recent' : 'severity')} />
        </View>
      </View>
    </View>
  );

  const empty =
    sessionsQ.isLoading || (recent.isLoading && recent.findings.length === 0) ? (
      <SkeletonRows rows={6} />
    ) : sessionsQ.isError && !sessionsQ.data ? (
      <ErrorState error={sessionsQ.error} onRetry={() => sessionsQ.refetch()} />
    ) : recent.findings.length === 0 ? (
      <EmptyState icon={CircleCheck} title="No findings" message={recent.totalSessions ? 'The latest runs reported no issues.' : 'Run a test to see findings here.'} />
    ) : (
      <EmptyState
        icon={ListFilter}
        title="Nothing matches"
        message="Try clearing filters or searching for something else."
        action={
          <Button
            label="Clear filters"
            size="sm"
            variant="secondary"
            onPress={() => {
              setSeverity(null);
              setCategories([]);
              setDomains([]);
              setQuery('');
            }}
          />
        }
      />
    );

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar title="Findings" scrollY={scrollY} />
      <AnimatedFlatList
        data={filtered}
        keyExtractor={(item) => item.key}
        onScroll={onScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        initialNumToRender={12}
        maxToRenderPerBatch={16}
        windowSize={9}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textSecondary} colors={[colors.accent]} />}
        renderItem={({ item, index }) => (
          <GroupedItem index={index} count={filtered.length}>
            <FindingRow
              finding={item.finding}
              context={item.session.domain}
              onPress={() =>
                navigation.navigate('FindingDetail', { domain: item.session.domain, sessionId: item.session.session_id, index: item.index })
              }
            />
          </GroupedItem>
        )}
      />

      <BottomSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <View style={styles.sheetFooter}>
            <Button
              label="Reset"
              variant="secondary"
              onPress={() => {
                setCategories([]);
                setDomains([]);
              }}
              style={styles.flex}
            />
            <Button label={`Show ${filtered.length}`} onPress={() => setFiltersOpen(false)} style={styles.flex} />
          </View>
        }
      >
        <SectionHeader title="Category" style={styles.sheetSection} />
        <Card padded={false} style={styles.sheetCard}>
          {facets.categories.map(([cat, n], i) => (
            <View key={cat} style={styles.optionPad}>
              <OptionRow
                multi
                label={categoryLabel(cat)}
                selected={categories.includes(cat)}
                onPress={() => setCategories((c) => (c.includes(cat) ? c.filter((x) => x !== cat) : [...c, cat]))}
                divider={i > 0}
                right={
                  <Text variant="caption" color="tertiary" tabular>
                    {n}
                  </Text>
                }
              />
            </View>
          ))}
        </Card>
        {facets.domains.length > 1 ? (
          <>
            <SectionHeader title="Target" />
            <Card padded={false} style={styles.sheetCard}>
              {facets.domains.map(([dom, n], i) => (
                <View key={dom} style={styles.optionPad}>
                  <OptionRow
                    multi
                    label={dom}
                    selected={domains.includes(dom)}
                    onPress={() => setDomains((d) => (d.includes(dom) ? d.filter((x) => x !== dom) : [...d, dom]))}
                    divider={i > 0}
                    right={
                      <Text variant="caption" color="tertiary" tabular>
                        {n}
                      </Text>
                    }
                  />
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  controls: { gap: 12, marginBottom: 14 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  chipScroll: { marginHorizontal: -20, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 20 },
  loading: { gap: 6 },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetSection: { marginTop: 4 },
  sheetCard: { marginBottom: 4 },
  optionPad: { paddingHorizontal: 14 },
  sheetFooter: { flexDirection: 'row', gap: 10 },
});
