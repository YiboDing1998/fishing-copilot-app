import React from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Fonts, Radius, Spacing, Typography, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = TextInputProps & { label?: string; error?: string };

export function TextField({ label, error, style, ...rest }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={styles.wrap}>
      {label ? (
        <AppText variant="caption" tone="secondary" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <TextInput
        placeholderTextColor={colors.muted}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          styles.input,
          Typography.bodyRegular,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.bad : focused ? colors.accentText : colors.text,
          },
          style,
        ]}
      />
      {error ? (
        <AppText variant="small" tone="bad">
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, flex: 1 },
  label: { fontFamily: Fonts.bold },
  // The ink outline is the look's mark for "type here".
  input: { minHeight: 52, borderRadius: Radius.lg, borderWidth: 2, paddingHorizontal: Spacing.md, paddingVertical: 12 },
});
