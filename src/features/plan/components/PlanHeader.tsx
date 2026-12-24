import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { JobState } from '@/services/api/plan-types';
import { Changes } from './VerdictCard';
import { Skin, round } from '@/theme';

const VERDICT: Record<string, [string, 'go' | 'no' | 'wait']> = {
  fishing: ['Go — verified spot', 'go'],
  scouting: ['Scouting only', 'wait'],
  none: ['No confirmed spot', 'no'],
  species_absent: ['Species not found here', 'no'],
};
const COLORS = {
  go: { color: Skin.ink, borderColor: Skin.ink },
  no: { color: Skin.noText, borderColor: Skin.no },
  wait: { color: Skin.unsureText, borderColor: Skin.ink },
};

/** The heading of a plan shown inside the chat (dashboard.js header): earlier plans, and a plan still being made. */
export function PlanHeader({ state, running }: { state: JobState; running?: boolean }) {
  const rec = state.recommendation ?? {};
  const trip = state.trip ?? {};
  const [words, tone] = VERDICT[rec.kind ?? (running ? '' : 'none')] ?? ['Still checking', 'wait'];
  return (
    <View style={styles.box}>
      <AppText style={styles.kicker}>{tr(`TRIP PLAN · ${trip.date ?? ''}`)}</AppText>
      <AppText style={styles.title}>{[trip.species, trip.location].filter(Boolean).join(' · ')}</AppText>
      <AppText style={[styles.verdict, COLORS[tone]]}>{tr(words)}</AppText>
      {rec.summary ? <AppText style={styles.summary}>{rec.summary}</AppText> : null}
      <Changes state={state} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  kicker: { color: Skin.ink, fontSize: 10, lineHeight: 15, fontWeight: '700', letterSpacing: 2 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  verdict: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: round(99), paddingVertical: 6, paddingHorizontal: 13, fontSize: 11, lineHeight: 16 },
  summary: { fontSize: 15, lineHeight: 24, color: Skin.ink },
});
