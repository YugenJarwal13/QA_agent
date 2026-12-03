import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Server } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@/api/client';
import { api } from '@/api/endpoints';
import { Button, Card, Chip, LogoMark, Notice, Text, TextField, TopBar } from '@/components/ui';
import type { RootStackParamList } from '@/navigation/types';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';
import { hostOf, isInsecureRemote, normalizeBaseUrl } from '@/utils/url';

type Props = NativeStackScreenProps<RootStackParamList, 'Connect' | 'ChangeServer'>;

export function ConnectScreen({ navigation, route }: Props) {
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const currentUrl = useSettings((s) => s.baseUrl);
  const recent = useSettings((s) => s.recentServers);
  const setBaseUrl = useSettings((s) => s.setBaseUrl);
  const editing = route.name === 'ChangeServer' && !!currentUrl;

  const [value, setValue] = useState(editing ? (currentUrl ?? '') : '');
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const normalized = normalizeBaseUrl(value);

  const connect = async (input = value) => {
    const url = normalizeBaseUrl(input);
    if (!url) {
      setError('Enter a server address, for example http://192.168.1.20:5000');
      return;
    }
    setError(null);
    setConnecting(true);
    try {
      await api.serverConfig(url);
      haptic('success');
      if (url !== currentUrl) qc.clear();
      setBaseUrl(url);
      if (editing && navigation.canGoBack()) navigation.goBack();
    } catch (e) {
      haptic('error');
      if (e instanceof ApiError && e.kind === 'http') {
        setError(
          e.status === 404
            ? `${hostOf(url)} responded, but it doesn't look like a QA Agent server (no /api/server-config).`
            : e.message,
        );
      } else if (e instanceof ApiError && e.kind === 'parse') {
        setError(`${hostOf(url)} responded with something other than the QA Agent API.`);
      } else {
        setError((e as Error).message);
      }
    } finally {
      setConnecting(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      {editing ? <TopBar back title="Server" alwaysShowTitle /> : null}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingTop: editing ? 12 : insets.top + 48, paddingBottom: insets.bottom + 32 },
          ]}
        >
          <Animated.View entering={FadeInDown.duration(380)}>
            {!editing ? (
              <View style={styles.brand}>
                <LogoMark size={52} />
              </View>
            ) : null}
            <Text variant="display">{editing ? 'Change server' : 'Connect to QA Agent'}</Text>
            <Text variant="body" color="secondary" style={styles.lead}>
              The app drives your existing QA Agent server: tests, live monitoring and reports all run there.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(380).delay(80)} style={styles.form}>
            <TextField
              label="Server address"
              icon={Server}
              value={value}
              onChangeText={(t) => {
                setValue(t);
                if (error) setError(null);
              }}
              placeholder="http://192.168.1.20:5000"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={() => connect()}
              mono
              error={error}
            />
            {normalized && isInsecureRemote(normalized) ? (
              <Notice
                tone="warning"
                title="Unencrypted connection"
                message="This address uses plain HTTP outside your local network. The QA Agent server has no authentication, so put it behind HTTPS before exposing it publicly."
              />
            ) : null}
            <Button label="Connect" iconRight={ArrowRight} onPress={() => connect()} loading={connecting} disabled={!value.trim()} />
          </Animated.View>

          {recent.length > 0 ? (
            <Animated.View entering={FadeInDown.duration(380).delay(140)} style={styles.recent}>
              <Text variant="overline" color="tertiary">
                Recent servers
              </Text>
              <View style={styles.chips}>
                {recent.map((url) => (
                  <Chip
                    key={url}
                    label={hostOf(url)}
                    selected={url === currentUrl}
                    onPress={() => {
                      setValue(url);
                      void connect(url);
                    }}
                  />
                ))}
              </View>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.duration(380).delay(200)}>
            <Card tone="elevated" style={styles.help}>
              <Text variant="section">Start the server for your network</Text>
              <Text variant="secondary" color="secondary" style={{ marginTop: 4 }}>
                By default the web server only listens on this computer. Bind it to your network so the phone can reach it:
              </Text>
              <View style={[styles.code, { backgroundColor: colors.terminalBg, borderRadius: radii.sm }]}>
                <Text variant="mono" color={colors.terminalText} selectable>
                  qa-agent-web --host 0.0.0.0 --port 5000
                </Text>
              </View>
              <Text variant="secondary" color="secondary">
                Then enter the computer's local IP address and port above. The phone and computer must be on the same network.
              </Text>
            </Card>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, maxWidth: 560, width: '100%', alignSelf: 'center' },
  brand: { marginBottom: 28 },
  lead: { marginTop: 10 },
  form: { marginTop: 32, gap: 14 },
  recent: { marginTop: 28, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  help: { marginTop: 32, gap: 10 },
  code: { paddingHorizontal: 12, paddingVertical: 10 },
});
