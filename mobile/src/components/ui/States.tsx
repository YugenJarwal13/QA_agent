import { CircleExclamationPoint, Info, RefreshCw, TriangleExclamationPoint, WifiOff, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Text } from './Text';

type EmptyProps = {
  icon: LucideIcon;
  title: string;
  message?: string;
  action?: ReactNode;
  compact?: boolean;
};

export function EmptyState({ icon: Icon, title, message, action, compact }: EmptyProps) {
  const { colors, radii } = useTheme();
  return (
    <View style={[styles.empty, compact && styles.compact]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.surfaceElevated, borderRadius: radii.lg }]}>
        <Icon size={22} color={colors.textSecondary} strokeWidth={1.8} />
      </View>
      <Text variant="section" align="center">
        {title}
      </Text>
      {message ? (
        <Text variant="callout" color="secondary" align="center" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry, compact }: { error: unknown; onRetry?: () => void; compact?: boolean }) {
  const isNetwork = error instanceof ApiError && error.isConnectivity;
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <EmptyState
      compact={compact}
      icon={isNetwork ? WifiOff : TriangleExclamationPoint}
      title={isNetwork ? 'Server unreachable' : "Couldn't load this"}
      message={message}
      action={onRetry ? <Button label="Try again" icon={RefreshCw} variant="secondary" size="sm" onPress={onRetry} /> : undefined}
    />
  );
}

type NoticeTone = 'info' | 'warning' | 'error' | 'success';

export function Notice({ tone = 'info', title, message, action }: { tone?: NoticeTone; title?: string; message: string; action?: ReactNode }) {
  const { colors, radii } = useTheme();
  const t = {
    info: { bg: colors.accentSubtle, fg: colors.accentText, icon: Info },
    warning: { bg: colors.warningSubtle, fg: colors.warning, icon: TriangleExclamationPoint },
    error: { bg: colors.errorSubtle, fg: colors.error, icon: CircleExclamationPoint },
    success: { bg: colors.successSubtle, fg: colors.success, icon: Info },
  }[tone];
  const Icon = t.icon;
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      style={[styles.notice, { backgroundColor: t.bg, borderRadius: radii.md }]}
    >
      <Icon size={17} color={t.fg} style={styles.noticeIcon} />
      <View style={styles.noticeBody}>
        {title ? (
          <Text variant="calloutMedium" color={t.fg}>
            {title}
          </Text>
        ) : null}
        <Text variant="secondary" color={tone === 'info' ? 'secondary' : t.fg}>
          {message}
        </Text>
        {action ? <View style={styles.noticeAction}>{action}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', paddingVertical: 44, paddingHorizontal: 24, gap: 8 },
  compact: { paddingVertical: 24 },
  iconWrap: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  message: { maxWidth: 320 },
  action: { marginTop: 12 },
  notice: { flexDirection: 'row', padding: 12, gap: 10 },
  noticeIcon: { marginTop: 1 },
  noticeBody: { flex: 1, gap: 2 },
  noticeAction: { marginTop: 8, alignItems: 'flex-start' },
});
