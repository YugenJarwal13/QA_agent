import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as WebBrowser from 'expo-web-browser';
import {
  CircleCheck,
  CircleX,
  FileJson,
  FileText,
  FileType,
  Film,
  Image as ImageIcon,
  Monitor,
  Sparkles,
  TriangleExclamationPoint,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { serverUrl } from '@/api/client';
import { useSessionPages } from '@/api/queries';
import type { PageRecord, SessionDetail, Severity } from '@/api/types';
import { DonutChart } from '@/components/charts/DonutChart';
import { SeverityBar } from '@/components/charts/SeverityBar';
import { FindingRow } from '@/components/domain/FindingRow';
import { ScreenshotThumb } from '@/components/domain/ScreenshotThumb';
import {
  Card,
  Chip,
  EmptyState,
  KeyValue,
  ListRow,
  MetricTile,
  Notice,
  SectionHeader,
  Skeleton,
  StatusBadge,
  Text,
} from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeProvider';
import { categoryIcon, categoryLabel } from '@/utils/categories';
import { formatDuration, humanize, pluralize } from '@/utils/format';
import { SEVERITIES, asSeverity, mergeCounts, severityLabel, severityRank } from '@/utils/severity';
import { pathOf } from '@/utils/url';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

export function OverviewTab({ session }: { session: SessionDetail }) {
  const { colors, radii } = useTheme();
  const counts = mergeCounts([session.findings_by_severity]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const categories = Object.entries(session.findings_by_category).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...categories.map(([, n]) => n));
  const cfg = session.config_summary;
  const warnings = Array.isArray(cfg.plan_warnings) ? (cfg.plan_warnings as unknown[]).map(str) : [];
  const urls = Array.isArray(cfg.urls) ? (cfg.urls as unknown[]).map(str) : [];
  const cases = session.nl_execution_results.length ? session.nl_execution_results : session.nl_test_cases;
  const cross = session.cross_browser_comparison;

  return (
    <View>
      <View style={styles.metrics}>
        <MetricTile label="Findings" value={session.total_findings} caption={session.unique_findings !== session.total_findings ? `${session.unique_findings} unique` : 'total'} />
        <MetricTile label="Pages" value={session.pages_tested} />
        <MetricTile label="Duration" value={formatDuration(session.duration_seconds)} />
      </View>

      {warnings.length ? (
        <View style={styles.block}>
          <Notice tone="warning" title="AI plan warnings" message={warnings.join('\n')} />
        </View>
      ) : null}

      <SectionHeader title="Severity" />
      <Card style={styles.severityCard}>
        <DonutChart counts={counts} size={116} stroke={12}>
          <Text variant="metricSmall" tabular>
            {total}
          </Text>
          <Text variant="caption" color="secondary">
            findings
          </Text>
        </DonutChart>
        <View style={styles.flex}>
          <SeverityBar counts={counts} height={6} />
        </View>
      </Card>

      {categories.length ? (
        <>
          <SectionHeader title="By category" />
          <Card style={styles.categories}>
            {categories.map(([cat, n]) => {
              const Icon = categoryIcon(cat);
              return (
                <View key={cat} style={styles.catRow} accessible accessibilityLabel={`${categoryLabel(cat)}: ${n}`}>
                  <Icon size={15} color={colors.textSecondary} />
                  <Text variant="callout" style={styles.catLabel} numberOfLines={1}>
                    {categoryLabel(cat)}
                  </Text>
                  <View style={[styles.catTrack, { backgroundColor: colors.chart.track, borderRadius: radii.xs }]}>
                    <View style={{ width: `${(n / maxCat) * 100}%`, height: '100%', backgroundColor: colors.accent, borderRadius: radii.xs }} />
                  </View>
                  <Text variant="calloutMedium" tabular style={styles.catNum}>
                    {n}
                  </Text>
                </View>
              );
            })}
          </Card>
        </>
      ) : null}

      {cases.length ? (
        <>
          <SectionHeader title="AI test cases" />
          <Card padded={false}>
            {cases.map((tc, i) => {
              const status = str(tc.status).toLowerCase();
              const passed = status === 'passed' || status === 'pass';
              const failed = status === 'failed' || status === 'fail' || status === 'error';
              const duration = Number(tc.total_duration_ms ?? 0);
              return (
                <ListRow
                  key={`${str(tc.id)}-${i}`}
                  icon={passed ? CircleCheck : failed ? CircleX : Sparkles}
                  iconColor={passed ? colors.success : failed ? colors.error : colors.accentText}
                  title={str(tc.title) || str(tc.name) || `Test case ${i + 1}`}
                  subtitle={[str(tc.id), status ? humanize(status) : '', duration ? `${(duration / 1000).toFixed(1)}s` : ''].filter(Boolean).join(' · ')}
                  divider={i > 0}
                />
              );
            })}
          </Card>
        </>
      ) : null}

      {cross ? (
        <>
          <SectionHeader title="Cross-browser" />
          <Card padded={false}>
            {Object.entries(cross.browser_matrix).map(([browser, m], i) => (
              <ListRow
                key={browser}
                icon={Monitor}
                title={`${humanize(browser)}${m.version ? ` ${m.version}` : ''}`}
                subtitle={m.error ?? `${pluralize(m.pages_tested, 'page')} · ${formatDuration(m.duration_seconds)}`}
                right={
                  <View style={styles.crossRight}>
                    <Text variant="calloutMedium" tabular>
                      {m.total_findings}
                    </Text>
                    <StatusBadge kind={m.status === 'error' || m.status === 'unavailable' ? 'failed' : m.total_findings ? 'issues' : 'passed'} label={humanize(m.status)} />
                  </View>
                }
                divider={i > 0}
              />
            ))}
            <View style={[styles.crossFoot, { borderTopColor: colors.border }]}>
              <Text variant="secondary" color="secondary">
                {pluralize(cross.total_common_findings, 'issue')} common to all browsers ·{' '}
                {Object.values(cross.browser_specific_findings).reduce((n, l) => n + l.length, 0)} browser-specific
              </Text>
            </View>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Configuration" />
      <Card style={styles.kvCard}>
        <KeyValue label="Mode" value={humanize(str(cfg.mode) || 'focused')} />
        <KeyValue label="Targets" value={urls.join('\n') || session.domain} mono divider />
        {cfg.headless !== undefined ? <KeyValue label="Headless" value={cfg.headless ? 'Yes' : 'No'} divider /> : null}
        {cfg.max_depth != null ? <KeyValue label="Max depth" value={str(cfg.max_depth)} divider /> : null}
        {cfg.max_pages != null ? <KeyValue label="Max pages" value={str(cfg.max_pages)} divider /> : null}
        <KeyValue label="Session ID" value={session.session_id} mono divider selectable />
      </Card>

      <ReportsSection session={session} />
    </View>
  );
}

export function ReportsSection({ session }: { session: SessionDetail }) {
  const rows: { key: string; title: string; subtitle: string; icon: typeof FileText; path: string }[] = [];
  if (session.reports.pdf) rows.push({ key: 'pdf', title: 'PDF report', subtitle: 'Generated by the server', icon: FileType, path: session.reports.pdf });
  if (session.reports.markdown) rows.push({ key: 'md', title: 'Markdown report', subtitle: 'Rendered by the server', icon: FileText, path: session.reports.markdown });
  if (session.reports.json) rows.push({ key: 'json', title: 'JSON report', subtitle: 'Raw machine-readable report', icon: FileJson, path: session.reports.json });
  if (!rows.length) return null;
  return (
    <>
      <SectionHeader title="Report files" />
      <Card padded={false}>
        {rows.map((r, i) => (
          <ListRow
            key={r.key}
            icon={r.icon}
            title={r.title}
            subtitle={r.subtitle}
            divider={i > 0}
            onPress={() => WebBrowser.openBrowserAsync(serverUrl(r.path)).catch(() => undefined)}
          />
        ))}
      </Card>
    </>
  );
}

export function FindingsTab({ session }: { session: SessionDetail }) {
  const navigation = useNavigation<Nav>();
  const { colors } = useTheme();
  const [severity, setSeverity] = useState<Severity | null>(null);
  const counts = mergeCounts([]);
  session.findings.forEach((f) => (counts[asSeverity(f.severity)] += 1));

  const list = useMemo(
    () =>
      session.findings
        .map((finding, index) => ({ finding, index }))
        .filter((r) => !severity || asSeverity(r.finding.severity) === severity)
        .sort((a, b) => severityRank(a.finding.severity) - severityRank(b.finding.severity)),
    [session.findings, severity],
  );

  if (!session.findings.length) {
    return (
      <Card>
        <EmptyState compact icon={CircleCheck} title="No findings" message="Every enabled check passed on the tested pages." />
      </Card>
    );
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipScroll}>
        <Chip label="All" count={session.findings.length} selected={!severity} onPress={() => setSeverity(null)} />
        {SEVERITIES.filter((s) => counts[s] > 0).map((s) => (
          <Chip key={s} label={severityLabel[s]} dotColor={colors.severity[s].solid} count={counts[s]} selected={severity === s} onPress={() => setSeverity(severity === s ? null : s)} />
        ))}
      </ScrollView>
      <Card padded={false}>
        {list.map((r, i) => (
          <FindingRow
            key={r.index}
            finding={r.finding}
            divider={i > 0}
            onPress={() => navigation.navigate('FindingDetail', { domain: session.domain, sessionId: session.session_id, index: r.index })}
          />
        ))}
      </Card>
    </View>
  );
}

function PageRow({ page, divider }: { page: PageRecord; divider: boolean }) {
  const { colors } = useTheme();
  const consoleErrors = page.console_errors?.length ?? 0;
  const networkErrors = page.network_errors?.length ?? 0;
  return (
    <View style={[styles.page, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
      <View style={styles.pageHead}>
        <View style={styles.flex}>
          <Text variant="calloutMedium" numberOfLines={1}>
            {page.title || pathOf(page.url)}
          </Text>
          <Text variant="monoSmall" color="tertiary" numberOfLines={1}>
            {page.url}
          </Text>
        </View>
        <Text variant="calloutMedium" tabular color={page.findings_count ? 'text' : 'success'}>
          {page.findings_count}
        </Text>
      </View>
      <View style={styles.pageStats}>
        <Stat label="Load" value={`${Math.round(page.load_time_ms)} ms`} warn={page.load_time_ms > 3000} />
        <Stat label="Interactive" value={page.interactive_elements} />
        <Stat label="Forms" value={page.forms_count} />
        <Stat label="Links" value={page.links_count} />
        <Stat label="Images" value={page.images_count} />
        {consoleErrors ? <Stat label="Console errors" value={consoleErrors} warn /> : null}
        {networkErrors ? <Stat label="Network errors" value={networkErrors} warn /> : null}
      </View>
    </View>
  );
}

function Stat({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="tertiary">
        {label}
      </Text>
      <Text variant="secondaryMedium" tabular color={warn ? 'warning' : 'text'}>
        {value}
      </Text>
    </View>
  );
}

export function PagesTab({ session }: { session: SessionDetail }) {
  const pagesQ = useSessionPages(session.domain, session.session_id, session.reports.json);
  const fallback = useMemo(() => {
    const map = new Map<string, number>();
    session.findings.forEach((f) => {
      const urls = f.affected_urls?.length ? f.affected_urls : [f.url];
      urls.filter(Boolean).forEach((u) => map.set(u, (map.get(u) ?? 0) + 1));
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [session.findings]);

  if (pagesQ.isLoading) {
    return (
      <Card>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ gap: 8, paddingVertical: 10 }}>
            <Skeleton width="60%" height={13} />
            <Skeleton width="85%" height={11} />
          </View>
        ))}
      </Card>
    );
  }

  if (pagesQ.data?.length) {
    return (
      <Card padded={false}>
        {pagesQ.data.map((p, i) => (
          <PageRow key={`${p.url}-${i}`} page={p} divider={i > 0} />
        ))}
      </Card>
    );
  }

  return (
    <View>
      {pagesQ.isError || !session.reports.json ? (
        <View style={styles.blockBottom}>
          <Notice message="Detailed page metrics aren't available for this session. Showing findings grouped by page instead." />
        </View>
      ) : null}
      {fallback.length ? (
        <Card padded={false}>
          {fallback.map(([url, n], i) => (
            <ListRow key={url} title={pathOf(url)} subtitle={url} mono divider={i > 0} right={<Text variant="calloutMedium" tabular>{n}</Text>} chevron={false} />
          ))}
        </Card>
      ) : (
        <Card>
          <EmptyState compact icon={TriangleExclamationPoint} title="No page data" message={session.pages_tested ? 'No per-page records were saved.' : 'No pages were successfully loaded in this run.'} />
        </Card>
      )}
    </View>
  );
}

export function MediaTab({ session }: { session: SessionDetail }) {
  const navigation = useNavigation<Nav>();
  const { width } = useWindowDimensions();
  const urls = useMemo(() => session.screenshots.map((p) => serverUrl(p)), [session.screenshots]);
  const thumbW = Math.floor((Math.min(width, 720) - 40 - 10) / 2);

  return (
    <View>
      {session.recording ? (
        <Card padded={false} style={styles.blockBottom}>
          <ListRow
            icon={Film}
            title="Session recording"
            subtitle="Opens the video in the browser"
            onPress={() => WebBrowser.openBrowserAsync(serverUrl(session.recording as string)).catch(() => undefined)}
          />
        </Card>
      ) : null}
      {urls.length ? (
        <View style={styles.grid}>
          {urls.map((u, i) => (
            <ScreenshotThumb
              key={u}
              uri={u}
              width={thumbW}
              label={decodeURIComponent(u.split('/').pop() ?? '')}
              onPress={() => navigation.navigate('ScreenshotViewer', { urls, index: i, title: session.domain })}
            />
          ))}
        </View>
      ) : (
        <Card>
          <EmptyState compact icon={ImageIcon} title="No screenshots" message="Enable screenshots in Developer Studio to capture evidence." />
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  metrics: { flexDirection: 'row', gap: 10 },
  block: { marginTop: 14 },
  blockBottom: { marginBottom: 12 },
  severityCard: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  categories: { gap: 12 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  catLabel: { width: 108 },
  catTrack: { flex: 1, height: 8, overflow: 'hidden' },
  catNum: { width: 32, textAlign: 'right' },
  crossRight: { alignItems: 'flex-end', gap: 4 },
  crossFoot: { borderTopWidth: 1, padding: 14 },
  kvCard: { paddingVertical: 4 },
  chips: { gap: 8, paddingHorizontal: 20 },
  chipScroll: { marginHorizontal: -20, marginBottom: 12, flexGrow: 0 },
  page: { padding: 14, gap: 10 },
  pageHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pageStats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  stat: { gap: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
