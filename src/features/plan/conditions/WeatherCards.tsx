/** Weather cards of the conditions tab (the web app's conditions.js): summary, hourly strip and the weather chart. */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { HourlyWeather } from '@/services/api/plan-types';
import { Spacing, useTheme, withAlpha } from '@/theme';
import { Bullets } from '../components/bits';
import { advice, pressureTrend, type ChartKind, type PressureTrend, bearing, fmt, inHg, num } from './wx-logic';
import { SkyIcon, skyOf, Small, Sources, Stat, Tabs, WindArrow, WxCard, WXC, wxStyles, type Ctx } from './wx';
import { WxChart, type Series } from './WxChart';

/** The hour at the window start, or 7 AM, or the first hour. */
export function nearHour({ win, hours }: Pick<Ctx, 'win' | 'hours'>) {
  return (win && hours.find((h) => Math.abs(Date.parse(h.time) - win.start) < 3_600_000)) || hours[7] || hours[0];
}

function usePressureLine() {
  const { t } = useTranslation();
  return (tr: PressureTrend | null) => {
    if (!tr) return '';
    const arrow = tr.direction === 'rising' ? '↑' : tr.direction === 'falling' ? '↓' : '→';
    return `${arrow} ${t(tr.direction === 'steady' ? 'wx.press.steady' : `wx.press.${tr.direction}_${tr.size}`)}`;
  };
}

export function HeroCard({ ctx, toggle }: { ctx: Ctx; toggle: React.ReactNode }) {
  const { t } = useTranslation();
  const pressureLine = usePressureLine();
  const { hours, win, kit } = ctx;
  const c = ctx.spot.conditions ?? {};
  const w = c.weather ?? {};
  const near = nearHour(ctx);
  const sky = skyOf(near, w.sun);
  const temps = hours.map((h) => kit.tv(h.temp_f)).filter(num);
  const days = (w.past_rain_days ?? []).filter((d) => num(d.rain_in));
  const window = ctx.state.recommendation?.window;
  const tips = [
    ...advice(hours, win, w).map((a) => t(`wx.advice.${a.key}`, a.values ?? {})),
    win && window ? t('wx.adviceWindow', { start: window.start, end: window.end }) : t('wx.adviceNoWindow'),
  ];
  const snowed = num(w.past_72h_snow_in) && w.past_72h_snow_in > 0;

  return (
    <WxCard title={kit.time(hours[12]?.time ?? near.time, { weekday: 'short', month: 'short', day: 'numeric' })} right={toggle}>
      <Small>
        {win ? t('wx.windowStart') : t('wx.at')} {kit.time(near.time, { hour: 'numeric' })}
      </Small>
      <View style={styles.heroMain}>
        <View style={styles.flex}>
          <AppText style={styles.heroTemp}>{fmt(kit.tv(near.temp_f))}°</AppText>
          <AppText variant="body">{t(sky.label)}</AppText>
          <Small>
            {temps.length ? `${t('wx.high')} ${fmt(Math.max(...temps))}° · ${t('wx.low')} ${fmt(Math.min(...temps))}°` : ''}
            {num(near.feels_f) ? ` · ${t('wx.feels')} ${fmt(kit.tv(near.feels_f))}${kit.deg}` : ''}
          </Small>
        </View>
        <SkyIcon kind={sky.kind} size={64} label={t(sky.label)} />
      </View>
      <View style={wxStyles.stats}>
        {num(near.wind_mph) ? (
          <Stat
            label={t('wx.windMph')}
            value={`${bearing(near.wind_dir)} ${fmt(near.wind_mph)}`}
            extra={num(near.gust_mph) ? `${t('wx.gusts')} ${fmt(near.gust_mph)}` : ''}
          >
            {near.wind_mph ? <WindArrow from={near.wind_dir} size={14} /> : null}
          </Stat>
        ) : null}
        {num(near.pressure_hpa) ? (
          <Stat label={t('wx.pressureInHg')} value={fmt(inHg(near.pressure_hpa), 2)} extra={pressureLine(pressureTrend(hours, Date.parse(near.time)))} />
        ) : null}
        {num(near.rain_chance) ? (
          <Stat label={t('wx.rainChance')} value={`${fmt(near.rain_chance)}%`} extra={num(near.humidity) ? `${t('wx.humidity')} ${fmt(near.humidity)}%` : ''} />
        ) : null}
        {num(w.past_72h_rain_in) ? (
          <Stat
            label={snowed ? t('wx.rainSnowPast') : t('wx.rainPast')}
            value={`${fmt(w.past_72h_rain_in, 2)} in`}
            extra={snowed ? `${t('wx.snow')} ${fmt(w.past_72h_snow_in, 1)} in` : ''}
          />
        ) : null}
      </View>
      {days.length ? <RainBars days={days as { day: string; rain_in: number }[]} ctx={ctx} /> : null}
      {c.point?.label ? (
        <Small>
          {c.regional ? t('wx.regionalPoint') : t('conditions.forecastPoint')}: {c.point.label}
        </Small>
      ) : null}
      <Bullets items={(c.hazards ?? []).map(kit.degText)} tone="bad" />
      <Bullets items={(c.cautions ?? []).map(kit.degText)} tone="warn" />
      <Bullets items={(c.alerts?.items ?? []).map((a) => `NWS ${a.event ?? ''}: ${a.headline ?? ''}`)} tone="bad" />
      <AppText variant="small">{tips.join(' ')}</AppText>
    </WxCard>
  );
}

/** Rain on each of the days before the trip: small bars under the 3-day total. */
function RainBars({ days, ctx }: { days: { day: string; rain_in: number }[]; ctx: Ctx }) {
  const top = Math.max(0.1, ...days.map((d) => d.rain_in));
  return (
    <View style={styles.rainDays}>
      {days.map((d) => (
        <View key={d.day} style={styles.rainDay}>
          <AppText variant="tiny" tone="secondary">
            {fmt(d.rain_in, 2)}
          </AppText>
          <View style={[styles.rainBar, { height: Math.max(2, (d.rain_in / top) * 26) }]} />
          <AppText variant="tiny" tone="secondary">
            {ctx.kit.time(`${d.day}T12:00:00${ctx.kit.offset || 'Z'}`, { weekday: 'short' })}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const COL = 52;

/** Every hour of the day, scrolling sideways with the labels fixed on the left; window hours highlighted. */
export function HourlyCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { hours, win, kit } = ctx;
  const sun = ctx.spot.conditions?.weather?.sun;
  const inWin = (h: HourlyWeather) => !!win && Date.parse(h.time) >= win.start && Date.parse(h.time) < win.end;
  const first = Math.max(0, hours.findIndex(inWin));
  const labels = [
    t('wx.time'),
    t('wx.skyRow'),
    `${t('wx.temp')} ${kit.deg}`,
    t('wx.rainPct'),
    t('wx.rainIn'),
    t('wx.windMph'),
    t('wx.gust'),
    t('wx.humidityPct'),
  ];
  return (
    <WxCard title={t('wx.hourly')} note={t('wx.hourlyNote')}>
      <View style={styles.strip}>
        <View style={[styles.labels, { borderRightColor: colors.border }]}>
          {labels.map((l) => (
            <AppText key={l} variant="tiny" tone="secondary" style={styles.cell} numberOfLines={1}>
              {l}
            </AppText>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentOffset={{ x: Math.max(0, (win ? first : 6) * COL - 40), y: 0 }}>
          {hours.map((h) => {
            const sky = skyOf(h, sun);
            const wet = num(h.rain_chance) && h.rain_chance >= 30;
            return (
              <View key={h.time} style={[styles.col, inWin(h) && { backgroundColor: withAlpha(colors.accent, 0.12) }]}>
                <AppText variant="tiny" tone="secondary" style={styles.cell}>
                  {kit.time(h.time, { hour: 'numeric' })}
                </AppText>
                <View style={styles.cell}>
                  <SkyIcon kind={sky.kind} size={18} label={t(sky.label)} />
                </View>
                <AppText variant="caption" style={[styles.cell, styles.bold]}>
                  {fmt(kit.tv(h.temp_f))}°
                </AppText>
                <AppText variant="small" style={[styles.cell, wet ? { color: WXC.rain } : {}]}>
                  {fmt(h.rain_chance)}
                </AppText>
                <AppText variant="small" tone={h.rain_in ? 'default' : 'secondary'} style={[styles.cell, h.rain_in ? { color: WXC.rain } : {}]}>
                  {fmt(h.rain_in, 2)}
                </AppText>
                <View style={[styles.cell, styles.wind]}>
                  {h.wind_mph ? <WindArrow from={h.wind_dir} /> : null}
                  <AppText variant="small">{fmt(h.wind_mph)}</AppText>
                </View>
                <AppText variant="small" tone="secondary" style={styles.cell}>
                  {fmt(h.gust_mph)}
                </AppText>
                <AppText variant="small" tone="secondary" style={styles.cell}>
                  {fmt(h.humidity)}
                </AppText>
              </View>
            );
          })}
        </ScrollView>
      </View>
      <AppText variant="tiny" tone="secondary">
        {t('wx.windKey')}
      </AppText>
    </WxCard>
  );
}

const HAS: Record<ChartKind, keyof HourlyWeather> = { temp: 'temp_f', wind: 'wind_mph', pressure: 'pressure_hpa', rain: 'rain_chance' };

/** One weather chart with a switch: temperature (and feels like), wind (and gusts), pressure, rain chance. */
export function TrendCard({ ctx, firstChart }: { ctx: Ctx; firstChart: ChartKind }) {
  const { t } = useTranslation();
  const { hours, win, kit } = ctx;
  const keys = (Object.keys(HAS) as ChartKind[]).filter((k) => hours.filter((h) => num(h[HAS[k]])).length > 1);
  const [kind, setKind] = useState<ChartKind | null>(null);
  if (!keys.length) return null;
  const shown = kind ?? (keys.includes(firstChart) ? firstChart : keys[0]);
  const rows = (pick: (h: HourlyWeather) => number | null | undefined) => hours.map((h) => ({ time: h.time, value: pick(h) }));
  const charts: Record<ChartKind, { series: Series[]; unit: string; digits?: number }> = {
    temp: {
      series: [
        { rows: rows((h) => kit.tv(h.temp_f)), label: t('wx.temp'), color: WXC.temp },
        { rows: rows((h) => kit.tv(h.feels_f)), label: t('wx.feels'), color: WXC.temp, dashed: true },
      ],
      unit: kit.deg,
    },
    wind: {
      series: [
        { rows: rows((h) => h.wind_mph), label: t('wx.wind'), color: WXC.wind },
        { rows: rows((h) => h.gust_mph), label: t('wx.gusts'), color: WXC.wind, dashed: true },
      ],
      unit: 'mph',
    },
    pressure: { series: [{ rows: rows((h) => inHg(h.pressure_hpa)), label: t('wx.pressure'), color: WXC.press }], unit: 'inHg', digits: 2 },
    rain: { series: [{ rows: rows((h) => h.rain_chance), label: t('wx.rain'), color: WXC.rain }], unit: '%' },
  };
  const names: Record<ChartKind, string> = { temp: t('wx.temperature'), wind: t('wx.wind'), pressure: t('wx.pressure'), rain: t('wx.rainChance') };
  const c = charts[shown];
  return (
    <WxCard title={t('wx.trend')} note={t('wx.trendNote')}>
      <Tabs options={keys.map((k) => [k, names[k]])} value={shown} onPick={setKind} />
      <WxChart key={shown} series={c.series} unit={c.unit} digits={c.digits} window={win} kit={kit} />
      {win ? <Small>{t('wx.shaded')}</Small> : null}
      <Sources rows={(ctx.spot.conditions?.sources ?? []).filter((s) => /open-meteo|weather\.gov/.test(s.url))} />
    </WxCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  heroMain: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  heroTemp: { fontSize: 56, fontWeight: '300', letterSpacing: -2 },
  rainDays: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  rainDay: { alignItems: 'center', gap: 2 },
  rainBar: { width: 16, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: WXC.rain },
  strip: { flexDirection: 'row' },
  labels: { borderRightWidth: StyleSheet.hairlineWidth, paddingRight: 6, maxWidth: 92 },
  col: { width: COL, alignItems: 'center', borderRadius: 10 },
  cell: { height: 26, textAlignVertical: 'center', lineHeight: 26, justifyContent: 'center' },
  bold: { fontWeight: '700' },
  wind: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
