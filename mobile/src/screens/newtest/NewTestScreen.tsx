import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ChevronRight, Bookmark, SlidersHorizontal, X, Zap, type LucideIcon } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, IconButton, ListRow, PressableScale, SectionHeader, Text } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { usePresets } from '@/store/presets';
import { useTheme } from '@/theme/ThemeProvider';
import { relativeTime } from '@/utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'NewTest'>;

function ModeCard({
  icon: Icon,
  title,
  description,
  points,
  onPress,
  accent,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  points: string[];
  onPress: () => void;
  accent?: boolean;
}) {
  const { colors, radii } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.985}
      accessibilityLabel={title}
      accessibilityHint={description}
      style={[styles.mode, { backgroundColor: colors.surface, borderColor: accent ? colors.accent : colors.border, borderRadius: radii.lg }]}
    >
      <View style={styles.modeHead}>
        <View style={[styles.modeIcon, { backgroundColor: accent ? colors.accent : colors.surfaceElevated, borderRadius: radii.md }]}>
          <Icon size={19} color={accent ? colors.onAccent : colors.text} strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="headline">{title}</Text>
          <Text variant="secondary" color="secondary">
            {description}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.textTertiary} />
      </View>
      <View style={styles.points}>
        {points.map((p) => (
          <View key={p} style={styles.point}>
            <View style={[styles.bullet, { backgroundColor: colors.textTertiary }]} />
            <Text variant="callout" color="secondary" style={{ flex: 1 }}>
              {p}
            </Text>
          </View>
        ))}
      </View>
    </PressableScale>
  );
}

export function NewTestScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const presets = usePresets((s) => s.presets);

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <Text variant="title">New test</Text>
        <IconButton icon={X} variant="filled" size={36} accessibilityLabel="Close" onPress={() => navigation.goBack()} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Animated.View entering={FadeInDown.duration(300)} style={{ gap: 12 }}>
          <ModeCard
            icon={Zap}
            accent
            title="Quick test"
            description="Describe what to check in plain English"
            points={['One URL, AI-planned test steps', 'Full UI, accessibility and error checks', 'Screenshots and PDF report']}
            onPress={() => navigation.replace('QuickTest')}
          />
          <ModeCard
            icon={SlidersHorizontal}
            title="Developer Studio"
            description="Every option the engine supports"
            points={['Crawl mode, multiple URLs and browsers', 'Authentication, DevOps and security suites', 'Concurrency, rate limits and presets']}
            onPress={() => navigation.replace('Studio')}
          />
        </Animated.View>

        {presets.length > 0 ? (
          <Animated.View entering={FadeInDown.duration(300).delay(80)}>
            <SectionHeader title="Saved presets" />
            <Card padded={false}>
              {presets.slice(0, 6).map((p, i) => (
                <ListRow
                  key={p.id}
                  icon={Bookmark}
                  title={p.name}
                  subtitle={`${p.form.urlsText.split('\n').filter(Boolean)[0] ?? 'No URL'} · saved ${relativeTime(p.savedAt)}`}
                  divider={i > 0}
                  onPress={() => navigation.replace('Studio', { presetId: p.id })}
                />
              ))}
            </Card>
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12 },
  content: { paddingHorizontal: 20, paddingTop: 8, maxWidth: 640, width: '100%', alignSelf: 'center' },
  mode: { borderWidth: 1, padding: 16, gap: 14 },
  modeHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  modeIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  points: { gap: 6, paddingLeft: 54 },
  point: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bullet: { width: 4, height: 4, borderRadius: 2 },
});
