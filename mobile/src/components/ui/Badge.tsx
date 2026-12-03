import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { Severity } from '@/api/types';
import { useTheme } from '@/theme/ThemeProvider';
import { asSeverity, severityLabel } from '@/utils/severity';
import { Text } from './Text';

export function SeverityBadge({ severity, compact }: { severity: Severity | string; compact?: boolean }) {
  const { colors, radii } = useTheme();
  const s = asSeverity(severity);
  const tone = colors.severity[s];
  return (
    <View
      accessibilityLabel={`${severityLabel[s]} severity`}
      style={[styles.badge, { backgroundColor: tone.bg, borderRadius: radii.sm }, compact && styles.compact]}
    >
      <View style={[styles.dot, { backgroundColor: tone.solid }]} />
      <Text variant="caption" color={tone.fg}>
        {severityLabel[s]}
      </Text>
    </View>
  );
}

export type StatusKind = 'running' | 'queued' | 'passed' | 'issues' | 'failed' | 'stopped' | 'neutral';

const STATUS_LABEL: Record<StatusKind, string> = {
  running: 'Running',
  queued: 'Queued',
  passed: 'Passed',
  issues: 'Issues found',
  failed: 'Failed',
  stopped: 'Stopped',
  neutral: 'No pages',
};

export function statusKindForSession(status: string): StatusKind {
  if (status === 'passed') return 'passed';
  if (status === 'issues_found') return 'issues';
  if (status === 'no_pages_tested') return 'neutral';
  return 'neutral';
}

export function statusKindForJob(status: string): StatusKind {
  switch (status) {
    case 'running':
      return 'running';
    case 'queued':
      return 'queued';
    case 'failed':
      return 'failed';
    case 'stopped':
      return 'stopped';
    default:
      return 'passed';
  }
}

export function StatusBadge({ kind, label }: { kind: StatusKind; label?: string }) {
  const { colors, radii } = useTheme();
  const tone = {
    running: { fg: colors.accentText, bg: colors.accentSubtle, dot: colors.accent },
    queued: { fg: colors.textSecondary, bg: colors.surfaceElevated, dot: colors.textTertiary },
    passed: { fg: colors.success, bg: colors.successSubtle, dot: colors.success },
    issues: { fg: colors.warning, bg: colors.warningSubtle, dot: colors.warning },
    failed: { fg: colors.error, bg: colors.errorSubtle, dot: colors.error },
    stopped: { fg: colors.textSecondary, bg: colors.surfaceElevated, dot: colors.textSecondary },
    neutral: { fg: colors.textSecondary, bg: colors.surfaceElevated, dot: colors.textTertiary },
  }[kind];
  return (
    <View style={[styles.badge, { backgroundColor: tone.bg, borderRadius: radii.sm }]}>
      {kind === 'running' ? <PulseDot color={tone.dot} /> : <View style={[styles.dot, { backgroundColor: tone.dot }]} />}
      <Text variant="caption" color={tone.fg}>
        {label ?? STATUS_LABEL[kind]}
      </Text>
    </View>
  );
}

export function PulseDot({ color, size = 7 }: { color: string; size?: number }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    p.value = withRepeat(withTiming(1, { duration: 1300 }), -1, false);
    return () => cancelAnimation(p);
  }, [p, reduced]);
  const halo = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - p.value),
    transform: [{ scale: 1 + p.value * 1.6 }],
  }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: color }, halo]}
      />
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 8,
    height: 24,
  },
  compact: { height: 22, paddingHorizontal: 7 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
