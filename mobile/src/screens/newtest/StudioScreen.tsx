import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowLeft, ArrowRight, Bookmark, ChevronDown, ChevronUp, Play, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BROWSERS,
  buildRunPayload,
  defaultRunForm,
  enabledCategoryLabels,
  parseUrls,
  validateForm,
  validateStep,
  type RunForm,
  type StudioStep,
} from '@/api/payload';
import { FormSection } from '@/components/form/FormControls';
import { StepDots } from '@/components/form/StepDots';
import {
  BottomSheet,
  Button,
  Card,
  IconButton,
  KeyValue,
  ListRow,
  Notice,
  SectionHeader,
  Text,
  TextField,
  ToggleRow,
  TopBar,
} from '@/components/ui';
import { useLaunchRun } from '@/hooks/useLaunchRun';
import type { RootStackParamList } from '@/navigation/types';
import { deletePreset, loadPresetForm, savePreset, secureStorageAvailable, usePresets, type Preset } from '@/store/presets';
import { useSettings } from '@/store/settings';
import { toast } from '@/store/toast';
import { useTheme } from '@/theme/ThemeProvider';
import { pluralize, relativeTime } from '@/utils/format';
import { displayUrl } from '@/utils/url';
import { AIStep, AuthStep, BasicsStep, BrowserStep, TestsStep } from './StudioSteps';

type Props = NativeStackScreenProps<RootStackParamList, 'Studio'>;

const STEPS: { key: StudioStep; label: string }[] = [
  { key: 'basic', label: 'Basics' },
  { key: 'categories', label: 'Tests' },
  { key: 'browser', label: 'Browser' },
  { key: 'auth', label: 'Auth' },
  { key: 'ai', label: 'AI' },
  { key: 'review', label: 'Review' },
];

function redactedPayload(form: RunForm): string {
  const payload = buildRunPayload(form);
  if (payload.auth) {
    const auth = { ...payload.auth };
    if (auth.password) auth.password = '••••••';
    if (auth.headers) auth.headers = Object.fromEntries(Object.keys(auth.headers).map((k) => [k, '••••••']));
    if (auth.cookies) auth.cookies = auth.cookies.map((c) => ({ ...c, value: '••••••' }));
    payload.auth = auth;
  }
  return JSON.stringify(payload, null, 2);
}

export function StudioScreen({ route }: Props) {
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const defaultProvider = useSettings((s) => s.defaultProvider);
  const defaultModel = useSettings((s) => s.defaultModel);
  const presets = usePresets((s) => s.presets);
  const { launch, isPending } = useLaunchRun();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [form, setForm] = useState<RunForm>(() => defaultRunForm(defaultProvider, defaultModel));
  const [index, setIndex] = useState(0);
  const [stepErrors, setStepErrors] = useState<Partial<Record<StudioStep, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [rememberSecrets, setRememberSecrets] = useState(false);
  const [showPayload, setShowPayload] = useState(false);

  const step = STEPS[index]!.key;

  useEffect(() => {
    const preset = presets.find((p) => p.id === route.params?.presetId);
    if (preset) void loadPresetForm(preset).then(setForm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.presetId]);

  const update = (patch: Partial<RunForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    if (stepErrors[step]) setStepErrors((e) => ({ ...e, [step]: undefined }));
  };

  const goTo = (i: number) => {
    setIndex(i);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const next = () => {
    const message = validateStep(form, step);
    if (message) {
      setStepErrors((e) => ({ ...e, [step]: message }));
      return;
    }
    goTo(Math.min(STEPS.length - 1, index + 1));
  };

  const start = async () => {
    const invalid = validateForm(form);
    if (invalid) {
      setStepErrors((e) => ({ ...e, [invalid.step]: invalid.message }));
      goTo(STEPS.findIndex((s) => s.key === invalid.step));
      return;
    }
    setSubmitError(null);
    try {
      await launch(buildRunPayload(form), { source: 'studio', categories: enabledCategoryLabels(form) });
    } catch (e) {
      setSubmitError((e as Error).message);
    }
  };

  const onSavePreset = async () => {
    try {
      await savePreset(presetName, form, rememberSecrets);
      toast({ tone: 'success', title: 'Preset saved', message: presetName.trim() });
      setPresetName('');
      setPresetsOpen(false);
    } catch (e) {
      toast({ tone: 'error', title: "Couldn't save preset", message: (e as Error).message });
    }
  };

  const onLoadPreset = async (preset: Preset) => {
    setForm(await loadPresetForm(preset));
    setStepErrors({});
    setPresetsOpen(false);
    goTo(0);
    toast({ tone: 'neutral', title: 'Preset loaded', message: preset.name });
  };

  const { valid: urls } = parseUrls(form.urlsText);
  const categories = useMemo(() => enabledCategoryLabels(form), [form]);
  const stepErrorFlags = STEPS.map((s) => !!stepErrors[s.key]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <TopBar
        back
        title="Developer Studio"
        alwaysShowTitle
        actions={<IconButton icon={Bookmark} accessibilityLabel="Presets" onPress={() => setPresetsOpen(true)} />}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <StepDots steps={STEPS.map((s) => s.label)} current={index} onSelect={goTo} errors={stepErrorFlags} />
          {stepErrors[step] ? (
            <View style={styles.stepError}>
              <Notice tone="error" message={stepErrors[step] as string} />
            </View>
          ) : null}

          <Animated.View key={step} entering={FadeIn.duration(200)}>
            {step === 'basic' ? <BasicsStep form={form} update={update} /> : null}
            {step === 'categories' ? <TestsStep form={form} update={update} /> : null}
            {step === 'browser' ? <BrowserStep form={form} update={update} /> : null}
            {step === 'auth' ? <AuthStep form={form} update={update} /> : null}
            {step === 'ai' ? <AIStep form={form} update={update} /> : null}
            {step === 'review' ? (
              <>
                <FormSection title="Targets">
                  {urls.length ? (
                    urls.map((u, i) => (
                      <View key={u} style={[styles.urlRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                        <Text variant="mono" numberOfLines={1}>
                          {displayUrl(u)}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <Text variant="callout" color="error" style={styles.urlRow}>
                      No valid URLs
                    </Text>
                  )}
                  <EditLink onPress={() => goTo(0)} />
                </FormSection>

                <FormSection title="Configuration">
                  <KeyValue label="Mode" value={form.mode === 'explore' ? `Explore · depth ${form.maxDepth} · up to ${pluralize(form.maxPages, 'page')}` : 'Focused'} />
                  <KeyValue label="Tests" value={`${categories.length} enabled`} divider />
                  <KeyValue label="Browsers" value={BROWSERS.filter((b) => form.browsers[b]).join(', ')} divider />
                  <KeyValue label="Viewport" value={`${form.viewportWidth}×${form.viewportHeight}${form.headless ? '' : ' · headed'}`} mono divider />
                  <KeyValue label="Concurrency" value={`${form.workers} worker${form.workers === 1 ? '' : 's'} · ${form.rateLimit ? `${form.rateLimit}/s` : 'no rate limit'}`} divider />
                  <KeyValue label="Auth" value={form.auth.mode === 'none' ? 'None' : form.auth.mode} divider />
                  <KeyValue label="AI" value={form.instructions.trim() ? `${form.provider} · ${form.model || 'default'}` : 'Not used'} divider />
                </FormSection>

                <FormSection title="Enabled tests">
                  <View style={styles.tags}>
                    {categories.map((c) => (
                      <View key={c} style={[styles.tag, { backgroundColor: colors.surfaceElevated, borderColor: colors.border, borderRadius: radii.sm }]}>
                        <Text variant="secondaryMedium">{c}</Text>
                      </View>
                    ))}
                  </View>
                  <EditLink onPress={() => goTo(1)} />
                </FormSection>

                {form.instructions.trim() ? (
                  <FormSection title="Instructions">
                    <Text variant="callout" style={styles.urlRow}>
                      “{form.instructions.trim()}”
                    </Text>
                  </FormSection>
                ) : null}

                <Pressable
                  onPress={() => setShowPayload((v) => !v)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showPayload }}
                  style={styles.payloadToggle}
                >
                  <Text variant="calloutMedium" color="accent">
                    {showPayload ? 'Hide request payload' : 'Show request payload'}
                  </Text>
                  {showPayload ? <ChevronUp size={16} color={colors.accentText} /> : <ChevronDown size={16} color={colors.accentText} />}
                </Pressable>
                {showPayload ? (
                  <View style={[styles.payload, { backgroundColor: colors.terminalBg, borderRadius: radii.md }]}>
                    <Text variant="monoSmall" color={colors.terminalText} selectable>
                      POST /api/run{'\n'}
                      {redactedPayload(form)}
                    </Text>
                  </View>
                ) : null}

                {submitError ? (
                  <View style={styles.stepError}>
                    <Notice tone="error" title="Couldn't start the run" message={submitError} />
                  </View>
                ) : null}
              </>
            ) : null}
          </Animated.View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.footerRow}>
            {index > 0 ? <Button label="Back" icon={ArrowLeft} variant="secondary" onPress={() => goTo(index - 1)} style={styles.flex} /> : null}
            {step === 'review' ? (
              <Button label="Start run" icon={Play} onPress={start} loading={isPending} style={{ flex: 2 }} hapticFeedback />
            ) : (
              <Button label={`Next: ${STEPS[index + 1]?.label}`} iconRight={ArrowRight} onPress={next} style={{ flex: 2 }} />
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      <BottomSheet visible={presetsOpen} onClose={() => setPresetsOpen(false)} title="Presets" subtitle="Save this configuration or load a saved one.">
        <View style={styles.sheetSection}>
          <TextField label="Preset name" value={presetName} onChangeText={setPresetName} placeholder="e.g. Staging smoke test" />
          {secureStorageAvailable ? (
            <ToggleRow
              label="Remember credentials"
              description="Stored in the device keychain, never in plain storage"
              value={rememberSecrets}
              onValueChange={setRememberSecrets}
            />
          ) : (
            <Text variant="secondary" color="tertiary">
              Credentials are not saved with presets on this platform.
            </Text>
          )}
          <Button label="Save preset" variant="secondary" disabled={!presetName.trim()} onPress={onSavePreset} />
        </View>
        {presets.length ? (
          <>
            <SectionHeader title="Saved" />
            <Card padded={false}>
              {presets.map((p, i) => (
                <ListRow
                  key={p.id}
                  title={p.name}
                  subtitle={`${parseUrls(p.form.urlsText).valid.length} URL(s) · ${relativeTime(p.savedAt)}${p.hasSecrets ? ' · credentials saved' : ''}`}
                  divider={i > 0}
                  onPress={() => onLoadPreset(p)}
                  chevron={false}
                  right={
                    <IconButton
                      icon={Trash2}
                      size={34}
                      color={colors.textTertiary}
                      accessibilityLabel={`Delete preset ${p.name}`}
                      onPress={() => void deletePreset(p)}
                    />
                  }
                />
              ))}
            </Card>
          </>
        ) : null}
      </BottomSheet>
    </View>
  );
}

function EditLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel="Edit" style={styles.edit}>
      <Text variant="secondaryMedium" color="accent">
        Edit
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 32, maxWidth: 640, width: '100%', alignSelf: 'center' },
  stepError: { marginTop: 12 },
  urlRow: { paddingVertical: 11 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 12 },
  tag: { borderWidth: 1, paddingHorizontal: 9, paddingVertical: 5 },
  edit: { alignSelf: 'flex-end', paddingBottom: 10 },
  payloadToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 24, alignSelf: 'flex-start' },
  payload: { marginTop: 10, padding: 14 },
  footer: { borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12 },
  footerRow: { flexDirection: 'row', gap: 10, maxWidth: 640, width: '100%', alignSelf: 'center' },
  sheetSection: { gap: 12 },
});
