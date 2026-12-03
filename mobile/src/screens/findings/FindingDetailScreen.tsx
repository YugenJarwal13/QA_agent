import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Copy, ExternalLink, Lightbulb, Share2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { fileUrlForRelativePath } from '@/api/client';
import { useSession } from '@/api/queries';
import type { Finding } from '@/api/types';
import { CodeBlock } from '@/components/domain/CodeBlock';
import { ScreenshotThumb } from '@/components/domain/ScreenshotThumb';
import {
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  KeyValue,
  ListRow,
  SectionHeader,
  SeverityBadge,
  Skeleton,
  Text,
  TopBar,
} from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { toast } from '@/store/toast';
import { useTheme } from '@/theme/ThemeProvider';
import { categoryIcon, categoryLabel } from '@/utils/categories';
import { formatDateTime, humanize, parseServerDate } from '@/utils/format';
import { haptic } from '@/utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'FindingDetail'>;

const EVIDENCE_SKIP = new Set(['url', 'selector', 'screenshot']);

function stringify(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function summaryText(f: Finding): string {
  const head = [`[${String(f.severity).toUpperCase()}] ${f.title}`];
  if (f.url) head.push(`URL: ${f.url}`);
  if (f.element_selector) head.push(`Element: ${f.element_selector}`);
  const body = [f.description, f.recommendation ? `Recommendation: ${f.recommendation}` : ''].filter(Boolean);
  return [head.join('\n'), ...body].join('\n\n');
}

export function FindingDetailScreen({ route, navigation }: Props) {
  const { domain, sessionId, index } = route.params;
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const q = useSession(domain, sessionId);
  const finding = q.data?.findings[index];
  const [showAllUrls, setShowAllUrls] = useState(false);

  const evidence = useMemo(
    () => Object.entries(finding?.evidence ?? {}).filter(([k, v]) => !EVIDENCE_SKIP.has(k) && v !== null && v !== ''),
    [finding],
  );
  const metadata = useMemo(() => Object.entries(finding?.metadata ?? {}).filter(([, v]) => v !== null && v !== ''), [finding]);
  const screenshot = fileUrlForRelativePath(finding?.screenshot_path);

  const copy = async () => {
    if (!finding) return;
    await Clipboard.setStringAsync(summaryText(finding));
    haptic('success');
    toast({ tone: 'success', title: 'Copied to clipboard' });
  };
  const share = () => {
    if (!finding) return;
    Share.share({ message: summaryText(finding), title: finding.title }).catch(() => undefined);
  };

  if (q.isLoading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.bg }]}>
        <TopBar back title="Finding" alwaysShowTitle />
        <View style={styles.content}>
          <Skeleton width={90} height={22} />
          <Skeleton width="85%" height={26} style={{ marginTop: 16 }} />
          <Skeleton width="100%" height={14} style={{ marginTop: 18 }} />
          <Skeleton width="92%" height={14} style={{ marginTop: 8 }} />
          <Skeleton width="100%" height={180} radius={12} style={{ marginTop: 24 }} />
        </View>
      </View>
    );
  }

  if (!finding) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.bg }]}>
        <TopBar back title="Finding" alwaysShowTitle />
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <EmptyState icon={Lightbulb} title="Finding not found" message="This report may have been regenerated on the server." />
        )}
      </View>
    );
  }

  const CatIcon = categoryIcon(finding.category);
  const urls = finding.affected_urls ?? [];
  const visibleUrls = showAllUrls ? urls : urls.slice(0, 8);
  const shotWidth = Math.min(width, 720) - 40;

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        back
        title="Finding"
        alwaysShowTitle
        actions={
          <>
            <IconButton icon={Copy} accessibilityLabel="Copy finding" onPress={copy} />
            <IconButton icon={Share2} accessibilityLabel="Share finding" onPress={share} />
          </>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={FadeInDown.duration(280)}>
          <View style={styles.tags}>
            <SeverityBadge severity={finding.severity} />
            <View style={[styles.tag, { backgroundColor: colors.surfaceElevated, borderRadius: radii.sm }]}>
              <CatIcon size={13} color={colors.textSecondary} />
              <Text variant="caption" color="secondary">
                {categoryLabel(finding.category)}
              </Text>
            </View>
            {finding.tool ? (
              <View style={[styles.tag, { backgroundColor: colors.surfaceElevated, borderRadius: radii.sm }]}>
                <Text variant="caption" color="secondary">
                  {finding.tool}
                </Text>
              </View>
            ) : null}
          </View>
          <Text variant="title" style={styles.title} selectable>
            {finding.title}
          </Text>
          {finding.description ? (
            <Text variant="body" color="secondary" style={styles.description} selectable>
              {finding.description}
            </Text>
          ) : null}
        </Animated.View>

        {screenshot ? (
          <View style={styles.block}>
            <ScreenshotThumb
              uri={screenshot}
              width={shotWidth}
              height={Math.round(shotWidth * 0.6)}
              onPress={() => navigation.navigate('ScreenshotViewer', { urls: [screenshot], index: 0, title: finding.title })}
            />
          </View>
        ) : null}

        {finding.recommendation ? (
          <View style={styles.block}>
            <Card tone="accent" style={styles.fix}>
              <View style={styles.fixHead}>
                <Lightbulb size={16} color={colors.accentText} />
                <Text variant="section" color="accent">
                  How to fix
                </Text>
              </View>
              <Text variant="callout" selectable>
                {finding.recommendation}
              </Text>
            </Card>
          </View>
        ) : null}

        <SectionHeader title="Location" />
        <Card padded={false}>
          {finding.url ? (
            <ListRow
              title={finding.url}
              mono
              subtitle="Open page"
              icon={ExternalLink}
              onPress={() => WebBrowser.openBrowserAsync(finding.url).catch(() => undefined)}
              chevron={false}
            />
          ) : null}
          <View style={styles.kvPad}>
            {finding.element_selector ? (
              <KeyValue
                label="Element"
                divider={!!finding.url}
                value={
                  <Pressable
                    onPress={async () => {
                      await Clipboard.setStringAsync(finding.element_selector ?? '');
                      haptic('success');
                      toast({ tone: 'success', title: 'Selector copied' });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Copy selector ${finding.element_selector}`}
                  >
                    <Text variant="mono" align="right" color="accent">
                      {finding.element_selector}
                    </Text>
                  </Pressable>
                }
              />
            ) : null}
            {finding.element_text ? <KeyValue label="Element text" value={finding.element_text} divider /> : null}
            {finding.browser ? (
              <KeyValue label="Browser" value={`${finding.browser}${finding.browser_version ? ` ${finding.browser_version}` : ''}`} divider />
            ) : null}
            <KeyValue label="Detected" value={formatDateTime(parseServerDate(finding.timestamp))} divider />
            <KeyValue label="Test ID" value={finding.test_id} mono divider />
            <KeyValue label="Status" value={humanize(finding.status)} divider />
          </View>
        </Card>

        {finding.expected_behavior || finding.actual_behavior ? (
          <>
            <SectionHeader title="Behavior" />
            <View style={styles.compare}>
              {finding.expected_behavior ? (
                <Card style={styles.flex}>
                  <Text variant="overline" color="success">
                    Expected
                  </Text>
                  <Text variant="callout" style={styles.compareText}>
                    {finding.expected_behavior}
                  </Text>
                </Card>
              ) : null}
              {finding.actual_behavior ? (
                <Card style={styles.flex}>
                  <Text variant="overline" color="error">
                    Actual
                  </Text>
                  <Text variant="callout" style={styles.compareText}>
                    {finding.actual_behavior}
                  </Text>
                </Card>
              ) : null}
            </View>
          </>
        ) : null}

        {finding.steps_to_reproduce?.length ? (
          <>
            <SectionHeader title="Steps to reproduce" />
            <Card>
              {finding.steps_to_reproduce.map((step, i) => (
                <View key={i} style={styles.step}>
                  <View style={[styles.stepNum, { backgroundColor: colors.surfaceElevated }]}>
                    <Text variant="caption" tabular>
                      {i + 1}
                    </Text>
                  </View>
                  <Text variant="callout" style={styles.flex}>
                    {step}
                  </Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {urls.length > 1 ? (
          <>
            <SectionHeader title={`Affected pages · ${urls.length}`} />
            <Card padded={false}>
              {visibleUrls.map((u, i) => (
                <ListRow key={u} title={u} mono divider={i > 0} onPress={() => WebBrowser.openBrowserAsync(u).catch(() => undefined)} chevron={false} />
              ))}
              {urls.length > visibleUrls.length ? (
                <ListRow title={`Show ${urls.length - visibleUrls.length} more`} divider onPress={() => setShowAllUrls(true)} />
              ) : null}
            </Card>
          </>
        ) : null}

        {evidence.length ? (
          <>
            <SectionHeader title="Evidence" />
            <View style={styles.evidence}>
              {evidence.map(([k, v]) => {
                const text = stringify(v);
                const isBlock = text.length > 60 || text.includes('\n');
                return isBlock ? (
                  <View key={k} style={styles.evidenceItem}>
                    <Text variant="caption" color="secondary">
                      {humanize(k)}
                    </Text>
                    <CodeBlock value={text} />
                  </View>
                ) : (
                  <Card key={k} style={styles.evidenceInline}>
                    <KeyValue label={humanize(k)} value={text} mono selectable />
                  </Card>
                );
              })}
            </View>
          </>
        ) : null}

        {finding.raw_error ? (
          <>
            <SectionHeader title="Raw error" />
            <CodeBlock value={finding.raw_error} />
          </>
        ) : null}

        {metadata.length ? (
          <>
            <SectionHeader title="Metadata" />
            <Card style={styles.kvCard}>
              {metadata.map(([k, v], i) => (
                <KeyValue key={k} label={humanize(k)} value={stringify(v)} mono divider={i > 0} selectable />
              ))}
            </Card>
          </>
        ) : null}

        <SectionHeader title="Source" />
        <Card padded={false}>
          <ListRow
            title={domain}
            subtitle={`Session ${sessionId} · ${formatDateTime(parseServerDate(q.data?.start_time))}`}
            onPress={() => navigation.navigate('Session', { domain, sessionId })}
          />
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 48, paddingTop: 8, maxWidth: 720, width: '100%', alignSelf: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, height: 24 },
  title: { marginTop: 14 },
  description: { marginTop: 10 },
  block: { marginTop: 20 },
  fix: { gap: 8 },
  fixHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kvPad: { paddingHorizontal: 16 },
  kvCard: { paddingVertical: 4 },
  compare: { flexDirection: 'row', gap: 10 },
  compareText: { marginTop: 6 },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 7, alignItems: 'flex-start' },
  stepNum: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  evidence: { gap: 10 },
  evidenceItem: { gap: 6 },
  evidenceInline: { paddingVertical: 2 },
});
