import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useJobWatcher } from '@/hooks/useJobWatcher';
import { ActivityScreen } from '@/screens/activity/ActivityScreen';
import { ConnectScreen } from '@/screens/connect/ConnectScreen';
import { FindingDetailScreen } from '@/screens/findings/FindingDetailScreen';
import { FindingsScreen } from '@/screens/findings/FindingsScreen';
import { HomeScreen } from '@/screens/home/HomeScreen';
import { MonitorScreen } from '@/screens/monitor/MonitorScreen';
import { NewTestScreen } from '@/screens/newtest/NewTestScreen';
import { QuickTestScreen } from '@/screens/newtest/QuickTestScreen';
import { StudioScreen } from '@/screens/newtest/StudioScreen';
import { RunsScreen } from '@/screens/runs/RunsScreen';
import { AIReportScreen } from '@/screens/session/AIReportScreen';
import { ScreenshotViewerScreen } from '@/screens/session/ScreenshotViewerScreen';
import { SessionScreen } from '@/screens/session/SessionScreen';
import { SettingsScreen } from '@/screens/settings/SettingsScreen';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { TabBar } from './TabBar';
import type { RootStackParamList, TabParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

function TabsNavigator() {
  useJobWatcher();
  return (
    <Tabs.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Runs" component={RunsScreen} />
      <Tabs.Screen name="Findings" component={FindingsScreen} />
      <Tabs.Screen name="Activity" component={ActivityScreen} />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const { colors } = useTheme();
  const baseUrl = useSettings((s) => s.baseUrl);

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'default',
      }}
    >
      {baseUrl ? (
        <>
          <Stack.Screen name="Tabs" component={TabsNavigator} />
          <Stack.Screen name="NewTest" component={NewTestScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="QuickTest" component={QuickTestScreen} />
          <Stack.Screen name="Studio" component={StudioScreen} />
          <Stack.Screen name="Monitor" component={MonitorScreen} />
          <Stack.Screen name="Session" component={SessionScreen} />
          <Stack.Screen name="FindingDetail" component={FindingDetailScreen} />
          <Stack.Screen name="AIReport" component={AIReportScreen} />
          <Stack.Screen
            name="ScreenshotViewer"
            component={ScreenshotViewerScreen}
            options={{ presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: '#05070B' } }}
          />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="ChangeServer" component={ConnectScreen} />
        </>
      ) : (
        <Stack.Screen name="Connect" component={ConnectScreen} options={{ animation: 'fade' }} />
      )}
    </Stack.Navigator>
  );
}
