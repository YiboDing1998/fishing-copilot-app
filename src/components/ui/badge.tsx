import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Radius, withAlpha, useTheme } from '@/theme';
import { AppText } from './app-text';

export type Tone = 'go' | 'ok' | 'warn' | 'bad' | 'muted';

/** A small status pill (spot status, report outcome, verdict). */
export function Badge({ label, tone = 'muted' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  const color = { go: colors.go, ok: colors.ok, warn: colors.warn, bad: colors.bad, muted: colors.muted }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: withAlpha(color, 0.16), borderColor: withAlpha(color, 0.4) }]}>
      <AppText variant="tiny" style={{ color }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: Radius.full, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
});
