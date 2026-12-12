import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { Watch } from '@/services/api/watches';
import { Spacing } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { verdictOf } from '../plan/labels';

/** A followed spot: name, water and fish, its last verdict and date, the first change or the best window. */
export function SpotCard({ watch, onPress }: { watch: Watch; onPress: () => void }) {
  const { t } = useTranslation();
  const v = verdictOf(watch.kind);
  const water = watch.trip.waterbody || watch.trip.location || '';
  const line = watch.changes[0] || (watch.window ? t('today.bestWindow', { start: watch.window.start, end: watch.window.end }) : '');
  return (
    <Card onPress={onPress} accessibilityLabel={watch.primary || water}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <AppText variant="h3">{watch.primary || water}</AppText>
          <AppText variant="small" tone="secondary">
            {[water, watch.trip.species].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <Badge label={watch.last_date ? `${dayLabel(watch.last_date)} · ${t(v.key)}` : t(v.key)} tone={v.tone} />
      </View>
      {line ? <AppText variant="small">{line}</AppText> : null}
      {watch.emergency.length ? (
        <AppText variant="small" tone="warn">
          {t('today.emergencyCount', { count: watch.emergency.length })}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  flex: { flex: 1, gap: 2 },
});
