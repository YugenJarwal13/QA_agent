import { Check } from 'lucide-react-native';
import { Fragment } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';

type Props = {
  steps: string[];
  current: number;
  onSelect?: (index: number) => void;
  errors?: boolean[];
};

/** Horizontal step indicator; tappable when `onSelect` is provided. */
export function StepDots({ steps, current, onSelect, errors }: Props) {
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.scroll}>
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        const error = errors?.[i];
        const circleBg = error ? colors.error : active ? colors.accent : done ? colors.text : colors.surfaceElevated;
        const fg = error || active ? colors.onAccent : done ? colors.bg : colors.textTertiary;
        return (
          <Fragment key={label}>
            {i > 0 ? <View style={[styles.line, { backgroundColor: done || active ? colors.textTertiary : colors.border }]} /> : null}
            <Pressable
              onPress={() => {
                if (!onSelect) return;
                haptic('selection');
                onSelect(i);
              }}
              disabled={!onSelect}
              accessibilityRole={onSelect ? 'button' : undefined}
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Step ${i + 1} of ${steps.length}: ${label}${done ? ', completed' : ''}`}
              hitSlop={6}
              style={styles.step}
            >
              <View style={[styles.circle, { backgroundColor: circleBg }]}>
                {done && !error ? (
                  <Check size={12} color={fg} strokeWidth={3} />
                ) : (
                  <Text variant="caption" color={fg} style={styles.num}>
                    {i + 1}
                  </Text>
                )}
              </View>
              <Text variant="secondaryMedium" color={active ? 'text' : 'secondary'}>
                {label}
              </Text>
            </Pressable>
          </Fragment>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, marginHorizontal: -20 },
  row: { alignItems: 'center', paddingHorizontal: 20, paddingVertical: 8 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  circle: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  num: { fontSize: 11, lineHeight: 13 },
  line: { width: 18, height: 1, marginHorizontal: 8 },
});
