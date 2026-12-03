import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  helper?: string;
  error?: string | null;
  icon?: LucideIcon;
  mono?: boolean;
  secure?: boolean;
  trailing?: ReactNode;
  minLines?: number;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({
  label,
  helper,
  error,
  icon: Icon,
  mono,
  secure,
  trailing,
  multiline,
  minLines = 3,
  onFocus,
  onBlur,
  ref,
  ...rest
}: TextFieldProps) {
  const { colors, radii, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderColor = error ? colors.error : focused ? colors.accent : colors.border;
  const lineHeight = mono ? type.mono.lineHeight : type.body.lineHeight;

  return (
    <View style={styles.wrap}>
      {label ? (
        <Text variant="calloutMedium" color="secondary" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            borderColor,
            borderRadius: radii.md,
            backgroundColor: colors.surface,
            alignItems: multiline ? 'flex-start' : 'center',
          },
          focused && { borderWidth: 1.5 },
        ]}
      >
        {Icon ? <Icon size={17} color={colors.textTertiary} style={multiline ? styles.iconTop : undefined} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          multiline={multiline}
          secureTextEntry={secure && !revealed}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          maxFontSizeMultiplier={1.3}
          style={[
            mono ? type.mono : type.body,
            styles.input,
            { color: colors.text },
            multiline && { minHeight: lineHeight * minLines + 20, paddingTop: 12, paddingBottom: 12 },
          ]}
          {...rest}
        />
        {secure ? (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide value' : 'Show value'}
          >
            {revealed ? <EyeOff size={18} color={colors.textSecondary} /> : <Eye size={18} color={colors.textSecondary} />}
          </Pressable>
        ) : null}
        {trailing}
      </View>
      {error ? (
        <Text variant="secondary" color="error" style={styles.helper}>
          {error}
        </Text>
      ) : helper ? (
        <Text variant="secondary" color="tertiary" style={styles.helper}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 0 },
  label: { marginBottom: 6 },
  field: {
    borderWidth: 1,
    flexDirection: 'row',
    paddingHorizontal: 12,
    gap: 10,
    minHeight: 48,
  },
  input: { flex: 1, paddingVertical: 12, outlineStyle: 'none' } as never,
  iconTop: { marginTop: 14 },
  helper: { marginTop: 6 },
});
