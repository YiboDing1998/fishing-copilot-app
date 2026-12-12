import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import type { Job } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { addDays, dayLabel, isoDate } from '@/utils/dates';
import { verdictOf } from '../labels';
import { Bullets } from './bits';

type Props = {
  job: Job;
  /** "Get the latest intel" for a date; omitted when the plan cannot be updated. */
  onUpdate?: (date: string) => Promise<void>;
};

/** The verdict at the top of a spot page, with the quick update for the plan's day or another one. */
export function VerdictCard({ job, onUpdate }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = job.state;
  const rec = s.recommendation ?? {};
  const v = verdictOf(rec.kind);
  const tone = { go: colors.go, ok: colors.ok, warn: colors.warn, bad: colors.bad, muted: colors.muted }[v.tone];
  const canUpdate = !!onUpdate && (rec.kind === 'fishing' || rec.kind === 'scouting');
  const today = isoDate(new Date());
  const past = !s.trip?.date || s.trip.date < today;
  const [picking, setPicking] = useState(past);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(new Date(), i))).filter((d) => d !== s.trip?.date);

  const run = async (date: string) => {
    if (!onUpdate || busy) return;
    setBusy(true);
    try {
      await onUpdate(date);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: withAlpha(tone, 0.5) }]}>
      <View style={styles.top}>
        <AppText variant="small" tone="secondary">
          {s.trip?.date ? dayLabel(s.trip.date, { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
        </AppText>
        {s.refresh ? (
          <AppText variant="small" tone="accent">
            {t('verdict.quickUpdate')}
          </AppText>
        ) : null}
      </View>
      <View style={styles.big}>
        <View style={[styles.dot, { backgroundColor: tone }]} />
        <AppText variant="h1">{t(v.key)}</AppText>
      </View>
      {rec.summary ? <AppText>{rec.summary}</AppText> : null}
      {rec.window ? (
        <View style={styles.kv}>
          <AppText variant="small" tone="secondary">
            {t('plan.bestWindow')}
          </AppText>
          <AppText variant="body" tone="accent">
            {rec.window.start}–{rec.window.end}
          </AppText>
        </View>
      ) : null}
      {s.changes?.length ? (
        <View style={[styles.changes, { backgroundColor: colors.surfaceRaised }]}>
          <AppText variant="caption">{t('verdict.since', { date: s.refresh?.from_date ?? '' })}</AppText>
          <Bullets items={s.changes} />
        </View>
      ) : null}
      {canUpdate ? (
        <View style={styles.update}>
          {!past ? (
            <View style={styles.row}>
              <Button small label={t('verdict.latest')} loading={busy && !picked} onPress={() => run(s.trip?.date ?? today)} />
              <Button small variant="secondary" label={t('verdict.otherDay')} onPress={() => setPicking((p) => !p)} />
            </View>
          ) : (
            <AppText variant="small" tone="secondary">
              {t('verdict.dayPassed')}
            </AppText>
          )}
          {picking ? (
            <>
              <View style={styles.row}>
                {days.map((d) => (
                  <Chip
                    key={d}
                    label={d === today ? t('common.today') : dayLabel(d, { weekday: 'short', day: 'numeric' })}
                    selected={picked === d}
                    onPress={() => setPicked(d)}
                  />
                ))}
              </View>
              <Button small label={t('verdict.updateDay')} disabled={!picked} loading={busy && !!picked} onPress={() => picked && run(picked)} />
            </>
          ) : null}
          <AppText variant="small" tone="secondary">
            {t('verdict.updateNote')}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.xl, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm + 2 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  big: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  kv: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm },
  changes: { borderRadius: Radius.md, padding: Spacing.sm + 2, gap: 6 },
  update: { gap: Spacing.sm, marginTop: Spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
