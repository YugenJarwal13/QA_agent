import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Finding } from '@/api/types';
import { PressableScale, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { categoryIcon, categoryLabel } from '@/utils/categories';
import { pluralize } from '@/utils/format';
import { asSeverity, severityLabel } from '@/utils/severity';
import { pathOf } from '@/utils/url';

type Props = {
  finding: Finding;
  onPress: () => void;
  context?: string;
  divider?: boolean;
};

export const FindingRow = memo(function FindingRow({ finding, onPress, context, divider }: Props) {
  const { colors } = useTheme();
  const severity = asSeverity(finding.severity);
  const tone = colors.severity[severity];
  const Icon = categoryIcon(finding.category);
  const affected = finding.affected_urls?.length ?? 0;

  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.99}
      accessibilityLabel={`${severityLabel[severity]}: ${finding.title}`}
      accessibilityHint="Opens finding details"
    >
      <View style={[styles.row, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
        <View style={[styles.stripe, { backgroundColor: tone.solid }]} />
        <View style={styles.main}>
          <View style={styles.meta}>
            <Text variant="caption" color={tone.fg}>
              {severityLabel[severity]}
            </Text>
            <Text variant="caption" color="tertiary">
              ·
            </Text>
            <Icon size={12} color={colors.textTertiary} />
            <Text variant="caption" color="secondary" numberOfLines={1} style={styles.flexShrink}>
              {categoryLabel(finding.category)}
            </Text>
          </View>
          <Text variant="calloutMedium" numberOfLines={2}>
            {finding.title}
          </Text>
          <Text variant="monoSmall" color="tertiary" numberOfLines={1}>
            {context ? `${context} · ` : ''}
            {finding.url ? pathOf(finding.url) : finding.tool}
            {affected > 1 ? `  +${pluralize(affected - 1, 'page')}` : ''}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 13, paddingRight: 16, paddingLeft: 14 },
  stripe: { width: 3, borderRadius: 2, alignSelf: 'stretch' },
  main: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  flexShrink: { flexShrink: 1 },
});
