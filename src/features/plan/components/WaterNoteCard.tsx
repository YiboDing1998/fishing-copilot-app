import React from 'react';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Candidate, Trip } from '@/services/api/plan-types';
import { waterNote } from '../water-note';
import { IntelCard, Muted } from './bits';

/** Wind and waves for a boat trip, or the river's level for a river trip: a reminder with its numbers. */
export function WaterNoteCard({ spot, trip }: { spot: Candidate; trip?: Trip }) {
  const { t } = useTranslation();
  const note = waterNote(spot, trip);
  if (!note) return null;
  const { wind, river } = note;
  const facts = [
    wind && t('plan.water.wind', { range: [...new Set([Math.round(wind.low), Math.round(wind.high)])].join('–'), gust: Math.round(wind.gust) }),
    wind && wind.wave !== null && t('plan.water.waves', { ft: wind.wave.toFixed(1) }),
    river?.flow !== undefined && t('plan.water.flow', { now: Math.round(river.flow), low: Math.round(river.flowLow ?? 0) }),
    river?.level !== undefined && t('plan.water.level', { now: river.level.toFixed(1), up: (river.levelUp ?? 0).toFixed(1) }),
    river?.station,
  ].filter(Boolean);
  return (
    <IntelCard title={t(`plan.water.title.${note.title}`)}>
      <AppText tone={note.tone}>{t(`plan.water.say.${note.say}`)}</AppText>
      {facts.length ? <Muted>{facts.join(' · ')}</Muted> : null}
      {note.captain ? <Muted>{t('plan.water.captain')}</Muted> : null}
    </IntelCard>
  );
}
