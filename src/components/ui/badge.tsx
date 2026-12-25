import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Block, Radius, useTheme } from '@/theme';
import { AppText } from './app-text';

export type Tone = 'go' | 'ok' | 'warn' | 'bad' | 'muted';

/** A small status tag (spot status, report outcome, verdict): a solid colour block with ink text. */
export function Badge({ label, tone = 'muted' }: { label: string; tone?: Tone }) {
  const { colors } = useTheme();
  const fill = { go: Block.lime, ok: '#BFEBAA', warn: '#FFC94A', bad: Block.coral, muted: colors.surfaceRaised }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: fill }]}>
      <AppText variant="tiny" style={{ color: tone === 'muted' ? colors.textSecondary : Block.ink }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 4 },
});
