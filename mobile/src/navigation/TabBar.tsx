import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Bell, House, LayoutList, ListFilter, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { useUnreadCount } from '@/store/activity';
import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';
import type { TabParamList } from './types';

const TABS: Record<keyof TabParamList, { label: string; icon: LucideIcon }> = {
  Home: { label: 'Home', icon: House },
  Runs: { label: 'Test runs', icon: LayoutList },
  Findings: { label: 'Findings', icon: ListFilter },
  Activity: { label: 'Activity', icon: Bell },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const unread = useUnreadCount();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = TABS[route.name as keyof TabParamList];
        const focused = state.index === index;
        const Icon = meta.icon;
        const color = focused ? colors.text : colors.textTertiary;
        const badge = route.name === 'Activity' && unread > 0 ? unread : 0;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={badge ? `${meta.label}, ${badge} unread` : meta.label}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptic('selection');
                navigation.navigate(route.name as never);
              }
            }}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            style={styles.item}
          >
            <View style={[styles.indicator, { backgroundColor: focused ? colors.accent : 'transparent' }]} />
            <View>
              <Icon size={21} color={focused ? colors.accent : color} strokeWidth={focused ? 2.2 : 1.8} />
              {badge ? (
                <View style={[styles.badge, { backgroundColor: colors.error, borderColor: colors.surface }]}>
                  <Text variant="caption" color="#FFFFFF" style={styles.badgeText}>
                    {badge > 99 ? '99+' : badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text variant="caption" color={color} numberOfLines={1} maxFontSizeMultiplier={1.15}>
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 0 },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingTop: 9, minHeight: 52 },
  indicator: { position: 'absolute', top: 0, height: 2, width: 28, borderRadius: 1 },
  badge: {
    position: 'absolute',
    top: -5,
    right: -11,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  badgeText: { fontSize: 10, lineHeight: 12 },
});
