import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import type { Candidate, JobState } from '@/services/api/plan-types';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Spacing } from '@/theme';
import { clockTime } from '@/utils/dates';
import { Bullets, Metric, StatusBadge } from './bits';
import { Sparkline } from './Sparkline';

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const bearing = (deg?: number) => (typeof deg === 'number' ? COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16] : '');
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The fishing window on the trip day as epoch ms, using the forecast's own UTC offset. */
function windowMs(state: JobState, firstHour?: string) {
  const w = state.recommendation?.window;
  const date = state.trip?.date;
  if (!w || !date || !firstHour) return null;
  const offset = firstHour.slice(16) || '';
  const start = Date.parse(`${date}T${w.start}:00${offset}`);
  const end = Date.parse(`${date}T${w.end}:00${offset}`);
  return Number.isFinite(start) && Number.isFinite(end) ? { start, end } : null;
}

function SpotConditions({ spot, state }: { spot: Candidate; state: JobState }) {
  const { t } = useTranslation();
  const unit = useResearchPrefs((s) => s.tempUnit);
  const setUnit = useResearchPrefs((s) => s.setTempUnit);
  const c = spot.conditions ?? {};
  const hours = c.weather?.hours ?? [];
  const deg = (f?: number) => (num(f) ? Math.round(unit === 'C' ? ((f - 32) * 5) / 9 : f) : null);
  const win = windowMs(state, hours[0]?.time);
  const near = (win && hours.find((h) => Math.abs(Date.parse(h.time) - win.start) < 3_600_000)) || hours[7] || hours[0];
  const temps = hours.map((h) => deg(h.temp_f)).filter(num);
  const river = Object.entries(c.river?.series ?? {});

  return (
    <View style={styles.stack}>
      <Card title={spot.name} right={<StatusBadge status={spot.status} />}>
        {spot.status === 'unresolved' ? <AppText tone="warn">{t('conditions.scoutOnly')}</AppText> : null}
        {!c.hazards?.length && !c.cautions?.length ? <AppText tone="ok">{t('conditions.noHazards')}</AppText> : null}
        <Bullets items={c.hazards} tone="bad" />
        <Bullets items={c.cautions} tone="warn" />
        <Bullets items={(c.alerts?.items ?? []).map((a) => `NWS ${a.event ?? ''}: ${a.headline ?? ''}`)} tone="bad" />
        {c.gaps?.length ? (
          <AppText variant="small" tone="secondary">
            {t('conditions.notAvailable')}: {c.gaps.join('; ')}
          </AppText>
        ) : null}
      </Card>

      {hours.length ? (
        <Card
          title={t('conditions.weather')}
          right={
            <View style={styles.units}>
              {(['F', 'C'] as const).map((u) => (
                <Chip key={u} label={`°${u}`} selected={unit === u} onPress={() => setUnit(u)} />
              ))}
            </View>
          }
        >
          {c.point?.label ? (
            <AppText variant="small" tone="secondary">
              {t('conditions.forecastPoint')}: {c.point.label}
            </AppText>
          ) : null}
          <View style={styles.metrics}>
            {temps.length ? <Metric label={t('conditions.air')} value={`${Math.min(...temps)}–${Math.max(...temps)}°${unit}`} /> : null}
            {near && num(near.feels_f) ? <Metric label={t('conditions.feelsLike')} value={`${deg(near.feels_f)}°${unit}`} /> : null}
            {near && num(near.wind_mph) ? (
              <Metric label={t('conditions.wind')} value={`${bearing(near.wind_dir)} ${Math.round(near.wind_mph)} / ${Math.round(near.gust_mph ?? 0)} mph`} />
            ) : null}
            {near && num(near.pressure_hpa) ? <Metric label={t('conditions.pressure')} value={`${(near.pressure_hpa / 33.8639).toFixed(2)} inHg`} /> : null}
          </View>
          <Sparkline label={`${t('conditions.air')} · °${unit}`} points={hours.map((h) => ({ time: h.time, value: deg(h.temp_f) }))} window={win} />
          <Sparkline label={`${t('conditions.wind')} · mph`} points={hours.map((h) => ({ time: h.time, value: h.wind_mph ?? null }))} window={win} />
          <View style={styles.sun}>
            {c.weather?.sun?.sunrise ? (
              <AppText variant="small" tone="secondary">
                {t('conditions.sunrise')} {clockTime(c.weather.sun.sunrise)}
              </AppText>
            ) : null}
            {c.weather?.sun?.sunset ? (
              <AppText variant="small" tone="secondary">
                {t('conditions.sunset')} {clockTime(c.weather.sun.sunset)}
              </AppText>
            ) : null}
            {c.weather?.moon?.phase ? (
              <AppText variant="small" tone="secondary">
                {c.weather.moon.phase} · {c.weather.moon.illumination ?? 0}%
              </AppText>
            ) : null}
          </View>
          {num(c.weather?.past_72h_rain_in) && c.weather.past_72h_rain_in >= 1 ? (
            <AppText tone="warn">{t('conditions.recentRain', { inches: c.weather.past_72h_rain_in })}</AppText>
          ) : null}
        </Card>
      ) : null}

      {river.length ? (
        <Card title={t('conditions.river')}>
          <AppText variant="small" tone="secondary">
            USGS {c.river?.station_id} · {c.river?.station}
            {c.river?.distance_km ? ` · ${c.river.distance_km} km` : ''}
          </AppText>
          <View style={styles.metrics}>
            {river.map(([key, s]) => {
              const last = s.points[s.points.length - 1];
              if (!last) return null;
              const isF = key === 'water_temp' && /F/.test(s.unit ?? '');
              const value = isF ? `${deg(last.value)}°${unit}` : `${last.value.toFixed(1)} ${s.unit ?? ''}`;
              return <Metric key={key} label={t(`conditions.series.${key}`, { defaultValue: key })} value={value} />;
            })}
          </View>
          <AppText variant="small" tone="secondary">
            {t('conditions.riverNote')}
          </AppText>
        </Card>
      ) : null}

      {c.tide?.events?.length ? (
        <Card title={t('conditions.tide')}>
          <AppText variant="small" tone="secondary">
            NOAA {c.tide.station_id} · {c.tide.station}
          </AppText>
          {c.tide.events.map((e, i) => (
            <AppText key={i}>
              {e.type} {clockTime(e.time.replace(' ', 'T'))} · {num(e.height_ft) ? e.height_ft.toFixed(1) : '—'} ft
            </AppText>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

export function ConditionsTab({ state }: { state: JobState }) {
  const { t } = useTranslation();
  const spots = useMemo(() => {
    const primary = state.recommendation?.primary_id;
    return (state.candidates ?? [])
      .filter((c) => c.conditions)
      .sort((a, b) => Number(b.id === primary) - Number(a.id === primary));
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
      <SpotConditions spot={spot} state={state} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  units: { flexDirection: 'row', gap: 6 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  sun: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
});
