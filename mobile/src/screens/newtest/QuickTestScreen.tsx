import { ArrowRight, Globe, Link, Lock, Play, User } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BROWSER_CATEGORIES, MODEL_OPTIONS, buildQuickPayload } from '@/api/payload';
import type { LLMProviderId } from '@/api/types';
import { FormSection, ProviderPicker } from '@/components/form/FormControls';
import { StepDots } from '@/components/form/StepDots';
import { Button, Card, Chip, KeyValue, Notice, Text, TextField, ToggleRow, TopBar } from '@/components/ui';
import { useLaunchRun } from '@/hooks/useLaunchRun';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { displayUrl, normalizeTargetUrl } from '@/utils/url';

const EXAMPLES = [
  {
    label: 'Check login page',
    text: 'Check whether the login page works, test validation messages, and make sure invalid credentials display accessible errors.',
  },
  {
    label: 'Verify search',
    text: 'Verify search functionality, test keyword query filtering, and ensure pagination links work smoothly.',
  },
  {
    label: 'Test forms',
    text: 'Test all form input fields, ensure required indicators are clear, and check that submit triggers proper feedback.',
  },
];

const MAX_INSTRUCTIONS = 500;

export function QuickTestScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const defaultProvider = useSettings((s) => s.defaultProvider);
  const defaultModel = useSettings((s) => s.defaultModel);
  const { launch, isPending } = useLaunchRun();

  const [step, setStep] = useState<0 | 1>(0);
  const [url, setUrl] = useState('');
  const [instructions, setInstructions] = useState('');
  const [provider, setProvider] = useState<LLMProviderId>(defaultProvider);
  const [model, setModel] = useState(defaultModel || MODEL_OPTIONS[defaultProvider][0]?.value || '');
  const [authEnabled, setAuthEnabled] = useState(false);
  const [loginUrl, setLoginUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const target = normalizeTargetUrl(url);

  const toReview = () => {
    if (!url.trim()) return setUrlError('Enter the website URL to test.');
    if (!target) return setUrlError('Enter a valid URL, for example https://example.com');
    setUrl(target);
    setUrlError(null);
    setStep(1);
  };

  const run = async () => {
    if (!target) return;
    setSubmitError(null);
    try {
      await launch(
        buildQuickPayload({
          url: target,
          instructions,
          provider,
          model,
          auth: { enabled: authEnabled, loginUrl, username, password },
        }),
        { source: 'quick', categories: BROWSER_CATEGORIES.filter((c) => c.key !== 'test_wcag_compliance').map((c) => c.label) },
      );
    } catch (e) {
      setSubmitError((e as Error).message);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar back title="Quick test" alwaysShowTitle onBack={step === 1 ? () => setStep(0) : undefined} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: 24 }]}>
          <StepDots steps={['Describe', 'Review']} current={step} />

          {step === 0 ? (
            <Animated.View key="describe" entering={FadeIn.duration(220)}>
              <FormSection title="Website">
                <View style={styles.fieldPad}>
                  <TextField
                    icon={Globe}
                    value={url}
                    onChangeText={(t) => {
                      setUrl(t);
                      if (urlError) setUrlError(null);
                    }}
                    placeholder="https://example.com"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    error={urlError}
                    mono
                    accessibilityLabel="Website URL"
                  />
                </View>
              </FormSection>

              <FormSection title="What should the agent check?" description="Optional. The AI planner turns this into concrete test steps.">
                <View style={styles.fieldPad}>
                  <TextField
                    value={instructions}
                    onChangeText={(t) => setInstructions(t.slice(0, MAX_INSTRUCTIONS))}
                    placeholder="e.g. Check whether the login page works, verify product search and filtering, and make sure checkout completes without errors."
                    multiline
                    minLines={4}
                    accessibilityLabel="Test instructions"
                    trailing={null}
                  />
                  <View style={styles.counterRow}>
                    <View style={styles.examples}>
                      {EXAMPLES.map((ex) => (
                        <Chip key={ex.label} label={ex.label} onPress={() => setInstructions(ex.text)} />
                      ))}
                    </View>
                  </View>
                  <Text variant="caption" color="tertiary" align="right" tabular>
                    {instructions.length}/{MAX_INSTRUCTIONS}
                  </Text>
                </View>
              </FormSection>

              {instructions.trim() ? (
                <FormSection title="AI provider">
                  <View style={styles.fieldPad}>
                    <ProviderPicker provider={provider} model={model} onProvider={setProvider} onModel={setModel} />
                  </View>
                </FormSection>
              ) : null}

              <FormSection>
                <ToggleRow
                  label="Requires sign-in"
                  description="Log in with a test account before testing"
                  value={authEnabled}
                  onValueChange={setAuthEnabled}
                />
                {authEnabled ? (
                  <Animated.View entering={FadeInDown.duration(220)} style={styles.authFields}>
                    <TextField
                      label="Login page URL"
                      icon={Link}
                      value={loginUrl}
                      onChangeText={setLoginUrl}
                      placeholder={target ?? 'https://example.com/login'}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      helper="Defaults to the website URL"
                    />
                    <TextField
                      label="Username or email"
                      icon={User}
                      value={username}
                      onChangeText={setUsername}
                      placeholder="testuser@example.com"
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="username"
                    />
                    <TextField
                      label="Password"
                      icon={Lock}
                      value={password}
                      onChangeText={setPassword}
                      placeholder="••••••••"
                      secure
                      autoCapitalize="none"
                      textContentType="password"
                    />
                    <Text variant="secondary" color="tertiary">
                      Sent only to your QA Agent server for this run. Use a dedicated test account.
                    </Text>
                  </Animated.View>
                ) : null}
              </FormSection>
            </Animated.View>
          ) : (
            <Animated.View key="review" entering={FadeIn.duration(220)}>
              <FormSection title="Review">
                <KeyValue label="Target" value={target ? displayUrl(target) : '—'} mono />
                <KeyValue
                  label="Instructions"
                  value={instructions.trim() || 'Standard quality, user-flow and accessibility audit'}
                  divider
                />
                {instructions.trim() ? <KeyValue label="AI model" value={model || 'Server default'} mono divider /> : null}
                <KeyValue
                  label="Sign-in"
                  value={authEnabled ? `${username || 'No username'} · password ${password ? 'set' : 'not set'}` : 'None, public pages only'}
                  divider
                />
                <KeyValue label="Reports" value="Markdown, JSON, PDF (if available)" divider />
              </FormSection>
              <FormSection title="Included checks">
                <View style={styles.checks}>
                  {BROWSER_CATEGORIES.filter((c) => c.key !== 'test_wcag_compliance').map((c) => (
                    <View key={c.key} style={[styles.check, { borderColor: colors.border, backgroundColor: colors.surfaceElevated }]}>
                      <Text variant="secondaryMedium">{c.label}</Text>
                    </View>
                  ))}
                </View>
              </FormSection>
              {submitError ? (
                <View style={{ marginTop: 16 }}>
                  <Notice tone="error" title="Couldn't start the test" message={submitError} />
                </View>
              ) : null}
            </Animated.View>
          )}
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 12) }]}>
          {step === 0 ? (
            <Button label="Review" iconRight={ArrowRight} onPress={toReview} fullWidth />
          ) : (
            <View style={styles.footerRow}>
              <Button label="Edit" variant="secondary" onPress={() => setStep(0)} style={{ flex: 1 }} />
              <Button label="Start test" icon={Play} onPress={run} loading={isPending} style={{ flex: 2 }} hapticFeedback />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, maxWidth: 640, width: '100%', alignSelf: 'center' },
  fieldPad: { paddingVertical: 12, gap: 10 },
  counterRow: { flexDirection: 'row', alignItems: 'flex-start' },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flex: 1 },
  authFields: { gap: 14, paddingBottom: 14, paddingTop: 4 },
  checks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 12 },
  check: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  footer: { borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  footerRow: { flexDirection: 'row', gap: 10, maxWidth: 640, width: '100%', alignSelf: 'center' },
});
