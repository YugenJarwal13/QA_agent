import { ArrowDown } from 'lucide-react-native';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import type { LogEntry } from '@/api/jobEvents';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

function levelColor(entry: LogEntry, colors: ThemeColors, dark: boolean): string {
  switch (entry.level) {
    case 'error':
      return dark ? colors.error : '#FF8A91';
    case 'warn':
      return '#F4C277';
    case 'success':
      return '#5BD8A4';
    case 'page':
      return '#A8B3FF';
    case 'step':
      return '#8C97AE';
    case 'muted':
      return '#4C5568';
    case 'finding':
      return entry.severity === 'critical' || entry.severity === 'high' ? '#FFA772' : '#F4C277';
    default:
      return colors.terminalText;
  }
}

const TAG: Partial<Record<LogEntry['level'], string>> = {
  error: 'ERR ',
  warn: 'WARN',
  page: 'PAGE',
  step: 'STEP',
  finding: 'FIND',
  success: 'DONE',
};

const Line = memo(function Line({ entry, colors, dark }: { entry: LogEntry; colors: ThemeColors; dark: boolean }) {
  const color = levelColor(entry, colors, dark);
  const tag = entry.level === 'finding' && entry.severity ? entry.severity.slice(0, 4).toUpperCase().padEnd(4) : TAG[entry.level];
  return (
    <View style={styles.line}>
      <Text variant="monoSmall" color="#566079" style={styles.tag}>
        {tag ?? '    '}
      </Text>
      <Text variant="monoSmall" color={color} style={styles.text} selectable>
        {entry.text}
      </Text>
    </View>
  );
});

type Props = { logs: LogEntry[]; totalLogs: number; height: number; live: boolean };

/** Virtualized, tail-following log view. Following pauses when the user scrolls up. */
export function LiveTerminal({ logs, totalLogs, height, live }: Props) {
  const { colors, radii, scheme } = useTheme();
  const listRef = useRef<FlatList<LogEntry>>(null);
  const [following, setFollowing] = useState(true);
  const followingRef = useRef(true);

  useEffect(() => {
    if (followingRef.current && logs.length) {
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: false }));
    }
  }, [logs]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const atBottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 24;
    if (atBottom !== followingRef.current) {
      followingRef.current = atBottom;
      setFollowing(atBottom);
    }
  }, []);

  const hidden = totalLogs - logs.length;

  return (
    <View style={[styles.wrap, { height, backgroundColor: colors.terminalBg, borderRadius: radii.lg, borderColor: scheme === 'dark' ? colors.border : colors.terminalBg }]}>
      <FlatList
        ref={listRef}
        data={logs}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <Line entry={item} colors={colors} dark={scheme === 'dark'} />}
        onScroll={onScroll}
        scrollEventThrottle={32}
        nestedScrollEnabled
        initialNumToRender={30}
        maxToRenderPerBatch={40}
        windowSize={7}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          hidden > 0 ? (
            <Text variant="monoSmall" color="#566079" style={styles.trimmed}>
              … {hidden} earlier lines not shown
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          <Text variant="monoSmall" color="#566079">
            {live ? 'Waiting for output…' : 'No output was received.'}
          </Text>
        }
      />
      {!following && logs.length > 0 ? (
        <Pressable
          onPress={() => {
            followingRef.current = true;
            setFollowing(true);
            listRef.current?.scrollToEnd({ animated: true });
          }}
          accessibilityRole="button"
          accessibilityLabel="Jump to latest output"
          style={[styles.jump, { backgroundColor: colors.accent, borderRadius: radii.full }]}
        >
          <ArrowDown size={14} color={colors.onAccent} />
          <Text variant="caption" color="onAccent">
            Latest
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', borderWidth: 1 },
  content: { padding: 12, paddingBottom: 18 },
  line: { flexDirection: 'row', gap: 8, paddingVertical: 1.5 },
  tag: { width: 34 },
  text: { flex: 1 },
  trimmed: { marginBottom: 6 },
  jump: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 30,
  },
});
