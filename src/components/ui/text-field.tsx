import React from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Skin, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = TextInputProps & { label?: string; error?: string };

export function TextField({ label, error, style, ...rest }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={styles.wrap}>
      {label ? <AppText style={styles.label}>{label}</AppText> : null}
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
          {
            color: colors.text,
            backgroundColor: colors.fieldBg,
            borderColor: error ? colors.bad : focused ? colors.accent : colors.fieldBorder,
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
  wrap: { gap: 7, flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: Skin.ink },
  input: { borderRadius: 9, borderWidth: 1, padding: 11, fontSize: 16 },
});
