import { Image } from 'expo-image';
import { ImageOff } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { uri: string; label?: string; onPress: () => void; width: number; height?: number };

export function ScreenshotThumb({ uri, label, onPress, width, height = Math.round(width * 0.66) }: Props) {
  const { colors, radii } = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label ? `Screenshot ${label}` : 'Screenshot'}
      accessibilityHint="Opens full screen"
      style={[styles.wrap, { width, borderRadius: radii.md, borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}
    >
      {failed ? (
        <View style={[styles.fallback, { height }]}>
          <ImageOff size={18} color={colors.textTertiary} />
        </View>
      ) : (
        <Image
          source={{ uri }}
          style={{ width: '100%', height }}
          contentFit="cover"
          contentPosition="top"
          transition={180}
          recyclingKey={uri}
          onError={() => setFailed(true)}
        />
      )}
      {label ? (
        <View style={[styles.label, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
          <Text variant="monoSmall" color="secondary" numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { borderWidth: 1, overflow: 'hidden' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  label: { paddingHorizontal: 8, paddingVertical: 6, borderTopWidth: 1 },
});
