import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as WebBrowser from 'expo-web-browser';
import { FileType, Printer, Share2, Sparkles } from 'lucide-react-native';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { serverUrl } from '@/api/client';
import { pageUrls } from '@/api/endpoints';
import { useSession } from '@/api/queries';
import { Button, Card, EmptyState, ErrorState, IconButton, Skeleton, Text, TopBar } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDateTime, parseServerDate, pluralize } from '@/utils/format';
import { SummaryContent } from './AIAnalysis';

type Props = NativeStackScreenProps<RootStackParamList, 'AIReport'>;

export function AIReportScreen({ route, navigation }: Props) {
  const { domain, sessionId } = route.params;
  const { colors, radii } = useTheme();
  const q = useSession(domain, sessionId);
  const session = q.data;
  const summary = session?.summary;

  // The server's printable executive report; ?print=1 opens the print dialog (Save as PDF).
  const openPrintable = () => WebBrowser.openBrowserAsync(pageUrls.aiReport(domain, sessionId, true)).catch(() => undefined);

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        back
        title="Executive report"
        alwaysShowTitle
        actions={
          summary ? (
            <IconButton
              icon={Share2}
              accessibilityLabel="Share report link"
              onPress={() => Share.share({ message: `AI executive report · ${domain}\n${pageUrls.aiReport(domain, sessionId)}` }).catch(() => undefined)}
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {q.isLoading ? (
          <View style={{ gap: 12 }}>
            <Skeleton width="50%" height={12} />
            <Skeleton width="90%" height={28} />
            <Skeleton width="100%" height={140} radius={14} />
          </View>
        ) : !session ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !summary?.executive_summary ? (
          <EmptyState
            icon={Sparkles}
            title="No analysis yet"
            message="Generate the AI analysis from the session's AI tab first."
            action={<Button label="Go to AI tab" size="sm" variant="secondary" onPress={() => navigation.replace('Session', { domain, sessionId, tab: 'ai' })} />}
          />
        ) : (
          <Animated.View entering={FadeInDown.duration(280)}>
            <Text variant="overline" color="accent">
              QA Agent · Executive intelligence
            </Text>
            <Text variant="title" style={styles.title}>
              AI executive analysis and remediation plan
            </Text>
            <View style={[styles.meta, { backgroundColor: colors.surfaceElevated, borderRadius: radii.md }]}>
              <Meta label="Target" value={domain} />
              <Meta label="Session" value={sessionId} mono />
              <Meta label="Audited" value={formatDateTime(parseServerDate(session.start_time))} />
              <Meta label="Findings" value={`${session.total_findings} across ${pluralize(session.pages_tested, 'page')}`} />
            </View>

            <SummaryContent summary={summary} />

            <Card tone="elevated" style={styles.export}>
              <Text variant="section">Export</Text>
              <Text variant="secondary" color="secondary">
                Open the server's print-ready A4 report and choose Save as PDF, or share it from the browser.
              </Text>
              <Button label="Open printable report" icon={Printer} onPress={openPrintable} />
              {session.reports.pdf ? (
                <Button
                  label="Open PDF test report"
                  icon={FileType}
                  variant="secondary"
                  onPress={() => WebBrowser.openBrowserAsync(serverUrl(session.reports.pdf as string)).catch(() => undefined)}
                />
              ) : null}
            </Card>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.metaItem}>
      <Text variant="caption" color="tertiary">
        {label}
      </Text>
      <Text variant={mono ? 'monoMedium' : 'calloutMedium'} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 48, paddingTop: 8, maxWidth: 720, width: '100%', alignSelf: 'center' },
  title: { marginTop: 6 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', padding: 14, rowGap: 12, marginTop: 18, marginBottom: 20 },
  metaItem: { width: '50%', paddingRight: 8, gap: 2 },
  export: { gap: 10, marginTop: 28 },
});
