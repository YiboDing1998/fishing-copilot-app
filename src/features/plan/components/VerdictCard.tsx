import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import type { Job } from '@/services/api/plan-types';
import { Block, Fonts, Radius, Spacing, ToneBlock, useTheme } from '@/theme';
import { addDays, dayLabel, isoDate } from '@/utils/dates';
import { verdictOf } from '../labels';
import { Bullets } from './bits';

type Props = {
  job: Job;
  /** "Get the latest intel" for a date; omitted when the plan cannot be updated. */
  onUpdate?: (date: string) => Promise<void>;
};

/**
 * The verdict at the top of a spot page, with the quick update for the plan's day or another one. A block in the
 * verdict's colour; the type on it is ink in both themes.
 */
export function VerdictCard({ job, onUpdate }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = job.state;
  const rec = s.recommendation ?? {};
  const v = verdictOf(rec.kind);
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
    <View style={[styles.card, { backgroundColor: ToneBlock[v.tone] }]}>
      <View style={styles.top}>
        <AppText variant="caption" style={styles.kicker}>
          {s.trip?.date ? dayLabel(s.trip.date, { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
        </AppText>
        {s.refresh ? (
          <View style={styles.tag}>
            <AppText variant="tiny" style={styles.tagText}>
              {t('verdict.quickUpdate')}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText style={styles.big}>{t(v.key)}</AppText>
      {rec.summary ? <AppText style={styles.ink}>{rec.summary}</AppText> : null}
      {rec.window ? (
        <View style={styles.kv}>
          <AppText variant="small" style={styles.kicker}>
            {t('plan.bestWindow')}
          </AppText>
          <AppText variant="h2" style={styles.ink}>
            {rec.window.start}–{rec.window.end}
          </AppText>
        </View>
      ) : null}
      {s.changes?.length ? (
        <View style={[styles.changes, { backgroundColor: colors.surface }]}>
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
            <AppText variant="small" style={styles.kicker}>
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
          <AppText variant="small" style={styles.note}>
            {t('verdict.updateNote')}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.xxl, padding: Spacing.md + 2, gap: Spacing.sm + 2 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { color: Block.ink, fontFamily: Fonts.bold },
  tag: { backgroundColor: Block.ink, borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { color: '#FFFFFF' },
  big: { color: Block.ink, fontFamily: Fonts.black, fontSize: 46, lineHeight: 50, letterSpacing: -1.5 },
  ink: { color: Block.ink },
  note: { color: Block.ink, opacity: 0.72 },
  kv: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm },
  changes: { borderRadius: Radius.lg, padding: Spacing.sm + 4, gap: 6 },
  update: { gap: Spacing.sm, marginTop: Spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
