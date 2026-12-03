import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FileText, Info, RefreshCw, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { MODEL_OPTIONS } from '@/api/payload';
import { useAnalyzeSession } from '@/api/queries';
import type { AISummary, LLMProviderId, SessionDetail } from '@/api/types';
import { ProviderPicker } from '@/components/form/FormControls';
import { BottomSheet, Button, Card, EmptyState, LinearProgress, SectionHeader, Text } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useActivity } from '@/store/activity';
import { useSettings } from '@/store/settings';
import { toast } from '@/store/toast';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';
import { haptic } from '@/utils/haptics';

type Priority = { label: string; fg: string; bg: string };

/** Mirrors the priority bucketing of the server's ai_report.html template. */
export function priorityFor(rec: string, index: number, colors: ThemeColors): Priority {
  const s = colors.severity;
  if (rec.includes('P0') || rec.includes('Critical')) return { label: `P0 · ${index + 1}`, fg: s.critical.fg, bg: s.critical.bg };
  if (rec.includes('P1') || rec.includes('High')) return { label: `P1 · ${index + 1}`, fg: s.high.fg, bg: s.high.bg };
  if (rec.includes('P2') || rec.includes('Medium')) return { label: `P2 · ${index + 1}`, fg: s.medium.fg, bg: s.medium.bg };
  return { label: `Item ${index + 1}`, fg: s.low.fg, bg: s.low.bg };
}

export function SummaryContent({ summary }: { summary: AISummary }) {
  const { colors, radii } = useTheme();
  return (
    <View>
      <Card style={[styles.exec, { borderLeftColor: colors.accent }]}>
        <Text variant="overline" color="accent">
          Executive summary
        </Text>
        <Text variant="body" style={styles.execText} selectable>
          {summary.executive_summary}
        </Text>
      </Card>

      {summary.priority_recommendations?.length ? (
        <>
          <SectionHeader title="Prioritized remediation plan" />
          <View style={styles.list}>
            {summary.priority_recommendations.map((rec, i) => {
              const p = priorityFor(rec, i, colors);
              return (
                <Card key={i} style={styles.rec}>
                  <View style={[styles.priority, { backgroundColor: p.bg, borderRadius: radii.sm }]}>
                    <Text variant="caption" color={p.fg}>
                      {p.label}
                    </Text>
                  </View>
                  <Text variant="callout" style={styles.flex} selectable>
                    {rec}
                  </Text>
                </Card>
              );
            })}
          </View>
        </>
      ) : null}

      {summary.root_cause_clusters?.length ? (
        <>
          <SectionHeader title="Root-cause clusters" />
          <View style={styles.list}>
            {summary.root_cause_clusters.map((c, i) => (
              <Card key={`${c.label}-${i}`} style={styles.cluster}>
                <Text variant="section">{c.label}</Text>
                <View style={styles.clusterBlock}>
                  <Text variant="caption" color="tertiary">
                    Root cause
                  </Text>
                  <Text variant="callout" selectable>
                    {c.root_cause}
                  </Text>
                </View>
                <View style={[styles.clusterBlock, styles.fixBlock, { backgroundColor: colors.successSubtle, borderRadius: radii.md }]}>
                  <Text variant="caption" color="success">
                    Suggested fix
                  </Text>
                  <Text variant="callout" selectable>
                    {c.suggested_fix}
                  </Text>
                </View>
                {c.finding_titles?.length ? (
                  <Text variant="secondary" color="secondary">
                    Affects: {c.finding_titles.join(' · ')}
                  </Text>
                ) : null}
              </Card>
            ))}
          </View>
        </>
      ) : null}

      {summary.false_positive_candidates?.length ? (
        <>
          <SectionHeader title="Possible false positives" />
          <Card style={styles.list}>
            {summary.false_positive_candidates.map((fp, i) => (
              <View key={i} style={styles.fp}>
                <Info size={14} color={colors.textTertiary} style={styles.fpIcon} />
                <Text variant="callout" color="secondary" style={styles.flex}>
                  {fp}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {summary.cross_browser_analysis ? (
        <>
          <SectionHeader title="Cross-browser analysis" />
          <Card>
            <Text variant="callout" selectable>
              {summary.cross_browser_analysis}
            </Text>
          </Card>
        </>
      ) : null}
    </View>
  );
}

export function AITab({ session }: { session: SessionDetail }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const defaultProvider = useSettings((s) => s.defaultProvider);
  const defaultModel = useSettings((s) => s.defaultModel);
  const analyze = useAnalyzeSession(session.domain, session.session_id);
  const [sheet, setSheet] = useState(false);
  const [provider, setProvider] = useState<LLMProviderId>(defaultProvider);
  const [model, setModel] = useState(defaultModel || MODEL_OPTIONS[defaultProvider][0]?.value || '');
  const summary = session.summary;

  const run = async () => {
    setSheet(false);
    const base = useSettings.getState().baseUrl ?? '';
    try {
      await analyze.mutateAsync({ provider, model: model || undefined });
      haptic('success');
      toast({ tone: 'success', title: 'AI analysis ready', message: session.domain });
      useActivity.getState().record({
        id: `analysis:${session.domain}/${session.session_id}:${Date.now()}`,
        type: 'analysis_completed',
        title: `AI analysis completed · ${session.domain}`,
        detail: `${session.total_findings} findings analyzed`,
        baseUrl: base,
        domain: session.domain,
        sessionId: session.session_id,
      });
    } catch (e) {
      haptic('error');
      toast({ tone: 'error', title: 'AI analysis failed', message: (e as Error).message });
      useActivity.getState().record({
        id: `analysis_failed:${session.domain}/${session.session_id}:${Date.now()}`,
        type: 'analysis_failed',
        title: `AI analysis failed · ${session.domain}`,
        detail: (e as Error).message,
        baseUrl: base,
        domain: session.domain,
        sessionId: session.session_id,
      });
    }
  };

  return (
    <View>
      {analyze.isPending ? (
        <Animated.View entering={FadeIn}>
          <Card style={styles.pending}>
            <View style={styles.pendingHead}>
              <Sparkles size={17} color={colors.accentText} />
              <Text variant="section">Analyzing {session.total_findings} findings</Text>
            </View>
            <Text variant="secondary" color="secondary">
              The server is clustering root causes and building a remediation plan with {provider}. This usually takes under a minute.
            </Text>
            <LinearProgress value={null} />
          </Card>
        </Animated.View>
      ) : null}

      {summary?.executive_summary ? (
        <>
          <SummaryContent summary={summary} />
          <View style={styles.actions}>
            <Button
              label="Executive report"
              icon={FileText}
              onPress={() => navigation.navigate('AIReport', { domain: session.domain, sessionId: session.session_id })}
              style={styles.flex}
            />
            <Button label="Regenerate" icon={RefreshCw} variant="secondary" disabled={analyze.isPending} onPress={() => setSheet(true)} style={styles.flex} />
          </View>
        </>
      ) : !analyze.isPending ? (
        <Card>
          <EmptyState
            compact
            icon={Sparkles}
            title="No AI analysis yet"
            message="Generate an executive summary, prioritized remediation plan and root-cause clusters from this run's findings."
            action={<Button label="Generate analysis" icon={Sparkles} onPress={() => setSheet(true)} />}
          />
        </Card>
      ) : null}

      <BottomSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="AI analysis"
        subtitle="Runs on the QA Agent server. If the chosen provider has no key configured, the server falls back to one that does."
        footer={<Button label="Analyze findings" icon={Sparkles} onPress={run} />}
      >
        <ProviderPicker provider={provider} model={model} onProvider={setProvider} onModel={setModel} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  exec: { borderLeftWidth: 3, gap: 8 },
  execText: { lineHeight: 24 },
  list: { gap: 10 },
  rec: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  priority: { paddingHorizontal: 8, height: 22, justifyContent: 'center', marginTop: 1 },
  cluster: { gap: 10 },
  clusterBlock: { gap: 2 },
  fixBlock: { padding: 10 },
  fp: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  fpIcon: { marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24 },
  pending: { gap: 10, marginBottom: 16 },
  pendingHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
