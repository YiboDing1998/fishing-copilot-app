import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { Typography, useTheme } from '@/theme';

type Variant = keyof typeof Typography;
type Tone = 'default' | 'secondary' | 'accent' | 'bad' | 'warn' | 'ok' | 'onAccent';

type Props = TextProps & { variant?: Variant; tone?: Tone; style?: TextStyle | TextStyle[] };

/** Text in the theme's type scale and colors. */
export function AppText({ variant = 'bodyRegular', tone = 'default', style, ...rest }: Props) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    secondary: colors.textSecondary,
    accent: colors.accentText,
    bad: colors.bad,
    warn: colors.warn,
    ok: colors.ok,
    onAccent: colors.onAccent,
  }[tone];
  return <Text {...rest} style={[Typography[variant], { color }, style as TextStyle]} />;
}
