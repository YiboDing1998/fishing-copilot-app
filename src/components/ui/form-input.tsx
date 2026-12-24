import React, { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme';

/** The web app's plain field (.pc-input): a dark box, lime around it while typing. `pill` is the round one. */
export function FormInput({ pill, style, multiline, ...rest }: TextInputProps & { pill?: boolean }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      multiline={multiline}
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
        pill ? styles.pill : null,
        multiline ? styles.multiline : null,
        { color: colors.text, backgroundColor: colors.surface, borderColor: focused ? colors.accent : colors.border },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  input: { borderWidth: 1, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, minHeight: 44, fontSize: 16 },
  pill: { borderRadius: 999, paddingVertical: 7, minHeight: 38, fontSize: 14 },
  multiline: { textAlignVertical: 'top', lineHeight: 24 },
});
