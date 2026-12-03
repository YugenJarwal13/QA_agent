import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

/** Renders one row of a visually grouped list inside a virtualized list. */
export function GroupedItem({ index, count, children }: { index: number; count: number; children: ReactNode }) {
  const { colors, radii } = useTheme();
  const first = index === 0;
  const last = index === count - 1;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: 1,
        borderBottomWidth: last ? 1 : 0,
        borderTopLeftRadius: first ? radii.lg : 0,
        borderTopRightRadius: first ? radii.lg : 0,
        borderBottomLeftRadius: last ? radii.lg : 0,
        borderBottomRightRadius: last ? radii.lg : 0,
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
}
