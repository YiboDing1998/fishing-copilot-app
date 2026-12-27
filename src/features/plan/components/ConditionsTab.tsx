import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import type { Candidate, JobState } from '@/services/api/plan-types';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Skin, Spacing, round } from '@/theme';
import { HeroCard, HourlyCard, TrendCard } from '../conditions/WeatherCards';
import { RiverCard, SkyCard, TideCard, WaterQualityCard, WavesCard } from '../conditions/WaterCards';
import { layout, windowMs, wxKit } from '../conditions/wx-logic';
import type { Ctx } from '../conditions/wx';
import { isEatWarning } from '../labels';
import { Bullets, StatusBadge } from './bits';

/**
 * One spot: a weather summary on top, then the cards that matter for this kind of water (rivers lead with the gauge,
 * the coast with tide and waves, lakes with wind), the hourly strip, the weather chart, and sun & moon.
 */
function SpotConditions({ spot, state }: { spot: Candidate; state: JobState }) {
  const { t } = useTranslation();
  const unit = useResearchPrefs((s) => s.tempUnit);
  const setUnit = useResearchPrefs((s) => s.setTempUnit);
  const c = spot.conditions ?? {};
  const hours = c.weather?.hours ?? [];
  const offset = hours[0]?.time.slice(16) ?? '';
  const plan = layout(spot.water_type);
  const ctx: Ctx = {
    spot,
    state,
    hours,
    win: hours.length ? windowMs(state, offset) : null,
    ymd: hours[0]?.time.slice(0, 10) ?? state.trip?.date ?? '',
    lat: c.point?.latitude,
    lon: c.point?.longitude,
    kit: wxKit(unit, offset),
  };
  const toggle = (
    <View style={styles.units}>
      {(['F', 'C'] as const).map((u) => (
        <Pressable
          key={u}
          onPress={() => setUnit(u)}
          accessibilityRole="button"
          accessibilityState={{ selected: unit === u }}
          hitSlop={8}
          style={[styles.unit, unit === u && styles.unitOn]}
        >
          <AppText style={[styles.unitText, unit === u && { color: Skin.onMain }]}>{`°${u}`}</AppText>
        </Pressable>
      ))}
    </View>
  );
  const cards = {
    hero: hours.length ? <HeroCard ctx={ctx} toggle={toggle} /> : null,
    hourly: hours.length ? <HourlyCard ctx={ctx} /> : null,
    trend: hours.length ? <TrendCard ctx={ctx} firstChart={plan.firstChart} /> : null,
    river: <RiverCard ctx={ctx} />,
    water_quality: <WaterQualityCard ctx={ctx} />,
    tide: <TideCard ctx={ctx} />,
    waves: <WavesCard ctx={ctx} />,
    sky: <SkyCard ctx={ctx} />,
  };

  return (
    <View style={styles.stack}>
      <View style={styles.spot}>
        <View style={styles.title}>
          <AppText style={styles.spotName}>{spot.name}</AppText>
          <View style={styles.waterTag}>
            <AppText style={styles.waterTagText}>{t(`wx.waterKind.${plan.kind}`)}</AppText>
          </View>
          <StatusBadge status={spot.status} />
        </View>
        {spot.status === 'unresolved' ? <AppText tone="warn">{t('conditions.scoutOnly')}</AppText> : null}
        {!c.hazards?.length && !c.cautions?.length ? <AppText style={styles.ok}>{t('conditions.noHazards')}</AppText> : null}
        {/* Without a forecast there is no weather card to hold them */}
        {!hours.length ? (
          <>
            <Bullets items={[...(c.hazards ?? []), ...(c.cautions ?? []).filter(isEatWarning)]} tone="bad" />
            <Bullets items={(c.cautions ?? []).filter((x) => !isEatWarning(x))} tone="warn" />
          </>
        ) : null}
        {c.gaps?.length ? (
          <AppText variant="small" tone="secondary">
            {t('conditions.notAvailable')}: {c.gaps.join('; ')}
          </AppText>
        ) : null}
      </View>
      {plan.cards.map((k) => (
        <React.Fragment key={k}>{cards[k]}</React.Fragment>
      ))}
    </View>
  );
}

export function ConditionsTab({ state }: { state: JobState }) {
  const { t } = useTranslation();
  const spots = useMemo(() => {
    const primary = state.recommendation?.primary_id;
    return (state.candidates ?? []).filter((c) => c.conditions).sort((a, b) => Number(b.id === primary) - Number(a.id === primary));
  }, [state]);
  const [picked, setPicked] = useState(0);
  if (!spots.length) return <AppText tone="secondary">{t('conditions.none')}</AppText>;
  const spot = spots[Math.min(picked, spots.length - 1)];
  return (
    <View style={styles.stack}>
      {spots.length > 1 ? (
        <View style={styles.chips}>
          {spots.map((s, i) => (
            <Chip key={s.id} label={s.name} selected={i === picked} onPress={() => setPicked(i)} />
          ))}
        </View>
      ) : null}
      <SpotConditions key={spot.id} spot={spot} state={state} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  units: { flexDirection: 'row', marginLeft: 'auto', borderWidth: 1, borderColor: Skin.line, borderRadius: round(99), overflow: 'hidden' },
  unit: { paddingVertical: 4, paddingHorizontal: 11 },
  unitOn: { backgroundColor: Skin.main },
  unitText: { fontSize: 12, lineHeight: 18, fontWeight: '700', color: Skin.grey },
  ok: { color: Skin.ink, fontSize: 13, lineHeight: 20 },
  spot: { gap: 6 },
  title: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm },
  spotName: { fontSize: 20, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  waterTag: { backgroundColor: Skin.soft, borderRadius: round(99), paddingHorizontal: 10, paddingVertical: 3 },
  waterTagText: { fontSize: 11, color: Skin.ink },
});
