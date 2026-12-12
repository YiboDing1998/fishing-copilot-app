import React from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Radius, Spacing, Typography, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = TextInputProps & { label?: string; error?: string };

export function TextField({ label, error, style, ...rest }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={styles.wrap}>
      {label ? (
        <AppText variant="caption" tone="secondary">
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
            backgroundColor: colors.surfaceRaised,
            borderColor: error ? colors.bad : focused ? colors.accent : colors.border,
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
  input: { minHeight: 48, borderRadius: Radius.md, borderWidth: 1, paddingHorizontal: Spacing.sm + 6, paddingVertical: 12 },
});
