import { Check, ChevronDown, Minus, Plus } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { LLMProviderId } from '@/api/types';
import { MODEL_OPTIONS, PROVIDERS } from '@/api/payload';
import { BottomSheet, Button, Card, PressableScale, Segmented, Text, TextField } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { haptic } from '@/utils/haptics';

export function FormSection({ title, description, children }: { title?: string; description?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.sectionHead}>
          <Text variant="section">{title}</Text>
          {description ? (
            <Text variant="secondary" color="secondary">
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

type StepperProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  hint?: string;
  divider?: boolean;
  decimals?: number;
};

export function NumberStepper({ label, value, onChange, min, max, step = 1, suffix, hint, divider, decimals = 0 }: StepperProps) {
  const { colors, radii, type } = useTheme();
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const clamp = (n: number) => Math.min(max, Math.max(min, Number(n.toFixed(decimals))));
  const commit = (text: string) => {
    const n = Number(text.replace(',', '.'));
    if (Number.isFinite(n)) onChange(clamp(n));
    else setDraft(String(value));
  };
  const bump = (dir: 1 | -1) => {
    haptic('selection');
    onChange(clamp(value + dir * step));
  };

  return (
    <View style={[styles.stepperRow, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="bodyMedium">{label}</Text>
        {hint ? (
          <Text variant="secondary" color="secondary">
            {hint}
          </Text>
        ) : null}
      </View>
      <View style={[styles.stepper, { borderColor: colors.border, borderRadius: radii.md, backgroundColor: colors.surfaceElevated }]}>
        <Pressable
          onPress={() => bump(-1)}
          disabled={value <= min}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          style={[styles.stepBtn, { opacity: value <= min ? 0.35 : 1 }]}
        >
          <Minus size={15} color={colors.text} />
        </Pressable>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onEndEditing={(e) => commit(e.nativeEvent.text)}
          onBlur={() => commit(draft)}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          accessibilityLabel={label}
          selectTextOnFocus
          maxFontSizeMultiplier={1.2}
          style={[type.monoMedium, styles.stepInput, { color: colors.text }]}
        />
        {suffix ? (
          <Text variant="caption" color="tertiary" style={styles.suffix}>
            {suffix}
          </Text>
        ) : null}
        <Pressable
          onPress={() => bump(1)}
          disabled={value >= max}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          style={[styles.stepBtn, { opacity: value >= max ? 0.35 : 1 }]}
        >
          <Plus size={15} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

type OptionRowProps = {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  divider?: boolean;
  multi?: boolean;
  right?: ReactNode;
};

export function OptionRow({ label, description, selected, onPress, divider, multi, right }: OptionRowProps) {
  const { colors, radii } = useTheme();
  return (
    <PressableScale
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      pressedScale={0.99}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={multi ? { checked: selected } : { selected }}
      accessibilityLabel={label}
      accessibilityHint={description}
    >
      <View style={[styles.option, divider && { borderTopWidth: 1, borderTopColor: colors.border }]}>
        <View
          style={[
            multi ? { borderRadius: radii.xs } : { borderRadius: 10 },
            styles.mark,
            { borderColor: selected ? colors.accent : colors.borderStrong, backgroundColor: selected ? colors.accent : 'transparent' },
          ]}
        >
          {selected ? multi ? <Check size={13} color={colors.onAccent} strokeWidth={3} /> : <View style={[styles.radioDot, { backgroundColor: colors.onAccent }]} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyMedium">{label}</Text>
          {description ? (
            <Text variant="secondary" color="secondary">
              {description}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </PressableScale>
  );
}

type ProviderPickerProps = {
  provider: LLMProviderId;
  model: string;
  onProvider: (p: LLMProviderId) => void;
  onModel: (m: string) => void;
};

/** LLM provider + model selection. Keys stay on the server (environment variables). */
export function ProviderPicker({ provider, model, onProvider, onModel }: ProviderPickerProps) {
  const { colors, radii } = useTheme();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const options = MODEL_OPTIONS[provider];
  const known = options.find((o) => o.value === model);
  const keyEnv = PROVIDERS.find((p) => p.value === provider)?.keyEnv;

  return (
    <View style={{ gap: 12 }}>
      <Segmented
        value={provider}
        onChange={(p) => {
          onProvider(p);
          onModel(MODEL_OPTIONS[p][0]?.value ?? '');
        }}
        options={PROVIDERS.map((p) => ({ value: p.value, label: p.label }))}
      />
      <PressableScale
        onPress={() => setOpen(true)}
        accessibilityLabel={`Model: ${model || 'server default'}`}
        accessibilityHint="Choose a model"
        style={[styles.modelButton, { borderColor: colors.border, borderRadius: radii.md, backgroundColor: colors.surface }]}
      >
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="tertiary">
            Model
          </Text>
          <Text variant="monoMedium" numberOfLines={1}>
            {known?.label ?? (model || 'Server default')}
          </Text>
        </View>
        <ChevronDown size={18} color={colors.textSecondary} />
      </PressableScale>
      <Text variant="secondary" color="tertiary">
        Uses the server's {keyEnv} environment variable. API keys never leave the server.
      </Text>

      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Choose model" subtitle={PROVIDERS.find((p) => p.value === provider)?.label}>
        <Card padded={false}>
          {options.map((o, i) => (
            <OptionRow
              key={o.value}
              label={o.label}
              description={o.label !== o.value ? o.value : undefined}
              selected={o.value === model}
              divider={i > 0}
              onPress={() => {
                onModel(o.value);
                setOpen(false);
              }}
            />
          ))}
        </Card>
        <View style={{ marginTop: 16, gap: 10 }}>
          <TextField
            label="Custom model ID"
            value={custom}
            onChangeText={setCustom}
            placeholder={known ? 'e.g. provider/model-name' : model}
            autoCapitalize="none"
            autoCorrect={false}
            mono
          />
          <Button
            label="Use custom model"
            variant="secondary"
            disabled={!custom.trim()}
            onPress={() => {
              onModel(custom.trim());
              setCustom('');
              setOpen(false);
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, gap: 10 },
  sectionHead: { gap: 2 },
  sectionCard: { paddingVertical: 4 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, height: 38, flexShrink: 0 },
  stepBtn: { width: 34, height: '100%', alignItems: 'center', justifyContent: 'center' },
  stepInput: { width: 64, textAlign: 'center', paddingVertical: 0, paddingHorizontal: 0, outlineStyle: 'none' } as never,
  suffix: { marginRight: 2 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, minHeight: 52 },
  mark: { width: 20, height: 20, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 7, height: 7, borderRadius: 4 },
  modelButton: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 12 },
});
