import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

/** Dark monospace block for raw errors and structured values; long content collapses. */
export function CodeBlock({ value, maxLines = 12 }: { value: string; maxLines?: number }) {
  const { colors, radii } = useTheme();
  const lines = value.split('\n').length;
  const long = lines > maxLines || value.length > 900;
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={[styles.block, { backgroundColor: colors.terminalBg, borderRadius: radii.md }]}>
      <Text variant="monoSmall" color={colors.terminalText} selectable numberOfLines={long && !expanded ? maxLines : undefined}>
        {value}
      </Text>
      {long ? (
        <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={8} accessibilityRole="button" style={styles.toggle}>
          <Text variant="caption" color="#A8B3FF">
            {expanded ? 'Show less' : `Show all ${lines} lines`}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { padding: 12 },
  toggle: { marginTop: 8, alignSelf: 'flex-start' },
});
