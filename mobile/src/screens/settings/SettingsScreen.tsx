import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { Info, LogOut, RefreshCw, Server, ShieldExclamationPoint, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { api } from '@/api/endpoints';
import { queryKeys, useServerConfig } from '@/api/queries';
import { FormSection, NumberStepper, ProviderPicker } from '@/components/form/FormControls';
import {
  Button,
  Card,
  ConfirmDialog,
  KeyValue,
  ListRow,
  Notice,
  PulseDot,
  Segmented,
  Text,
  ToggleRow,
  TopBar,
  useScrollY,
} from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useActivity } from '@/store/activity';
import { usePresets } from '@/store/presets';
import { useSettings, type ThemePreference } from '@/store/settings';
import { toast } from '@/store/toast';
import { useTheme } from '@/theme/ThemeProvider';
import { hostOf, isInsecureRemote } from '@/utils/url';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { scrollY, onScroll } = useScrollY();
  const qc = useQueryClient();
  const s = useSettings();
  const serverQ = useServerConfig();
  const presetCount = usePresets((p) => p.presets.length);
  const clearActivity = useActivity((a) => a.clear);
  const [confirm, setConfirm] = useState<'disconnect' | 'activity' | null>(null);
  const [poolDraft, setPoolDraft] = useState<number | null>(null);
  const [savingPool, setSavingPool] = useState(false);

  const pool = poolDraft ?? serverQ.data?.pool_size ?? 1;
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const savePool = async () => {
    setSavingPool(true);
    try {
      const res = await api.updatePoolSize(pool);
      qc.setQueryData(queryKeys.serverConfig(s.baseUrl), (prev: typeof serverQ.data) => (prev ? { ...prev, pool_size: res.pool_size } : prev));
      setPoolDraft(null);
      toast({ tone: 'success', title: 'Server updated', message: `Up to ${res.pool_size} concurrent test sessions` });
    } catch (e) {
      toast({ tone: 'error', title: "Couldn't update the server", message: (e as Error).message });
    } finally {
      setSavingPool(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar back title="Settings" alwaysShowTitle scrollY={scrollY} />
      <ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={styles.content}>
        <FormSection title="Server">
          <View style={styles.serverRow}>
            {serverQ.isSuccess ? <PulseDot color={colors.success} /> : <View style={[styles.dot, { backgroundColor: serverQ.isError ? colors.error : colors.textTertiary }]} />}
            <View style={styles.flex}>
              <Text variant="monoMedium" numberOfLines={1}>
                {s.baseUrl}
              </Text>
              <Text variant="secondary" color="secondary">
                {serverQ.isSuccess ? 'Connected' : serverQ.isError ? (serverQ.error as Error).message : 'Checking…'}
              </Text>
            </View>
          </View>
          {s.baseUrl && isInsecureRemote(s.baseUrl) ? (
            <View style={styles.noticePad}>
              <Notice tone="warning" message="Plain HTTP outside your local network. Use HTTPS when the server is reachable from the internet." />
            </View>
          ) : null}
          <ListRow flush icon={Server} title="Change server" onPress={() => navigation.navigate('ChangeServer')} divider />
          <ListRow flush icon={LogOut} title="Disconnect" destructive onPress={() => setConfirm('disconnect')} divider chevron={false} />
        </FormSection>

        {serverQ.data ? (
          <FormSection title="Server capacity" description="Changes the live server. Affects every client, not just this device.">
            <NumberStepper
              label="Concurrent sessions"
              hint={`Test runs executed in parallel (max ${serverQ.data.pool_size_max})`}
              value={pool}
              min={1}
              max={serverQ.data.pool_size_max}
              onChange={setPoolDraft}
            />
            {poolDraft !== null && poolDraft !== serverQ.data.pool_size ? (
              <View style={styles.poolActions}>
                <Button label="Cancel" variant="secondary" size="sm" onPress={() => setPoolDraft(null)} style={styles.flex} />
                <Button label="Apply to server" size="sm" loading={savingPool} onPress={savePool} style={styles.flex} />
              </View>
            ) : null}
          </FormSection>
        ) : null}

        <FormSection title="Appearance">
          <View style={styles.pad}>
            <Segmented<ThemePreference>
              value={s.themePreference}
              onChange={s.setThemePreference}
              options={[
                { value: 'system', label: 'System' },
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
              ]}
            />
          </View>
        </FormSection>

        <FormSection title="Test defaults" description="Used as the starting point for Quick test, Studio and AI analysis.">
          <View style={styles.pad}>
            <ProviderPicker provider={s.defaultProvider} model={s.defaultModel} onProvider={s.setDefaultProvider} onModel={s.setDefaultModel} />
          </View>
          <ToggleRow
            label="Open report when a run completes"
            description="From the live monitor"
            value={s.autoOpenSession}
            onValueChange={s.setAutoOpenSession}
            divider
          />
        </FormSection>

        <FormSection title="Notifications">
          <ToggleRow label="In-app banners" description="Shown when a run finishes while you use the app" value={s.inAppBanners} onValueChange={s.setInAppBanners} />
          <ToggleRow label="Run started" value={s.activity.runStarted} onValueChange={(v) => s.setActivityPreference('runStarted', v)} divider />
          <ToggleRow label="Run completed or stopped" value={s.activity.runFinished} onValueChange={(v) => s.setActivityPreference('runFinished', v)} divider />
          <ToggleRow label="Run failed" value={s.activity.runFailed} onValueChange={(v) => s.setActivityPreference('runFailed', v)} divider />
          <ToggleRow label="Critical findings" value={s.activity.criticalFindings} onValueChange={(v) => s.setActivityPreference('criticalFindings', v)} divider />
          <ToggleRow label="AI analysis" value={s.activity.analysis} onValueChange={(v) => s.setActivityPreference('analysis', v)} divider />
          <View style={styles.noticePad}>
            <Text variant="secondary" color="tertiary">
              Push notifications aren't available: the QA Agent server has no push service. Activity is recorded while the app is open.
            </Text>
          </View>
        </FormSection>

        <FormSection title="Interaction">
          <ToggleRow label="Haptic feedback" value={s.haptics} onValueChange={s.setHaptics} />
        </FormSection>

        <FormSection title="Account">
          <View style={styles.accountRow}>
            <ShieldExclamationPoint size={18} color={colors.warning} />
            <Text variant="callout" color="secondary" style={styles.flex}>
              No sign-in required. The QA Agent server has no authentication, so anyone who can reach {s.baseUrl ? hostOf(s.baseUrl) : 'it'} can start tests and read reports. Keep it on a trusted network.
            </Text>
          </View>
        </FormSection>

        <FormSection title="Data on this device">
          <ListRow flush icon={Trash2} title="Clear activity history" onPress={() => setConfirm('activity')} chevron={false} />
          <ListRow flush
            icon={RefreshCw}
            title="Clear cached server data"
            subtitle="Reloads sessions and reports from the server"
            onPress={() => {
              qc.clear();
              toast({ tone: 'neutral', title: 'Cache cleared' });
            }}
            chevron={false}
            divider
          />
          <KeyValue label="Saved presets" value={String(presetCount)} divider />
        </FormSection>

        <FormSection title="About">
          <KeyValue label="App version" value={version} />
          <KeyValue label="Expo SDK" value={Constants.expoConfig?.sdkVersion ?? '—'} divider />
          <KeyValue label="Server API" value="Flask · /api/*" divider />
          <View style={styles.aboutRow}>
            <Info size={15} color={colors.textTertiary} />
            <Text variant="secondary" color="tertiary" style={styles.flex}>
              QA Agent mobile is a client for the QA Agent engine. Tests, AI planning and reports run on the server.
            </Text>
          </View>
        </FormSection>
      </ScrollView>

      <ConfirmDialog
        visible={confirm === 'disconnect'}
        title="Disconnect from this server?"
        message="Your settings, presets and activity stay on this device. Runs on the server keep going."
        confirmLabel="Disconnect"
        destructive
        onConfirm={() => {
          setConfirm(null);
          qc.clear();
          s.disconnect();
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={confirm === 'activity'}
        title="Clear activity history?"
        message="Only the feed on this device is removed."
        confirmLabel="Clear"
        destructive
        onConfirm={() => {
          clearActivity();
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 48, maxWidth: 640, width: '100%', alignSelf: 'center' },
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  noticePad: { paddingBottom: 12 },
  pad: { paddingVertical: 12 },
  poolActions: { flexDirection: 'row', gap: 10, paddingBottom: 12 },
  accountRow: { flexDirection: 'row', gap: 12, paddingVertical: 12, alignItems: 'flex-start' },
  aboutRow: { flexDirection: 'row', gap: 10, paddingVertical: 12, alignItems: 'flex-start' },
});
