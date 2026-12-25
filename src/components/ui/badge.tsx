import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Block, Radius, ToneBlock } from '@/theme';
import { AppText } from './app-text';

export type Tone = 'go' | 'ok' | 'warn' | 'bad' | 'muted';

/** A small status tag (spot status, report outcome, verdict): a solid colour block with ink text. */
export function Badge({ label, tone = 'muted' }: { label: string; tone?: Tone }) {
  return (
    <View style={[styles.badge, { backgroundColor: ToneBlock[tone] }]}>
      <AppText variant="tiny" style={styles.label}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 4 },
  label: { color: Block.ink },
});
