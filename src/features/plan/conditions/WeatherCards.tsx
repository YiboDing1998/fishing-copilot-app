/** Weather cards of the conditions tab (the web app's conditions.js): summary, hourly strip and the weather chart. */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { isEatWarning } from '../labels';
import { AppText } from '@/components/ui/app-text';
import { serverText } from '@/i18n/server-text';
import type { HourlyWeather } from '@/services/api/plan-types';
import { advice, pressureTrend, type ChartKind, type PressureTrend, bearing, fmt, inHg, num } from './wx-logic';
import { Advice, SkyIcon, skyOf, Small, Sources, Stat, Tabs, WindArrow, WxCard, WXC, WXK, type Ctx } from './wx';
import { WxChart, type Series } from './WxChart';
import { Skin, round } from '@/theme';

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
    <View style={styles.hero}>
      <View style={styles.heroHead}>
        <AppText style={styles.when}>{kit.time(hours[12]?.time ?? near.time, { weekday: 'short', month: 'short', day: 'numeric' })}</AppText>
        <AppText style={[styles.when, styles.heroMuted]}>
          {win ? t('wx.windowStart') : t('wx.at')} {kit.time(near.time, { hour: 'numeric' })}
        </AppText>
        {toggle}
      </View>
      <View style={styles.heroMain}>
        <View style={styles.flex}>
          <AppText style={styles.heroTemp}>{fmt(kit.tv(near.temp_f))}°</AppText>
          <AppText style={styles.heroSky}>{t(sky.label)}</AppText>
          <AppText style={styles.heroMuted}>
            {temps.length ? `${t('wx.high')} ${fmt(Math.max(...temps))}° · ${t('wx.low')} ${fmt(Math.min(...temps))}°` : ''}
            {num(near.feels_f) ? ` · ${t('wx.feels')} ${fmt(kit.tv(near.feels_f))}${kit.deg}` : ''}
          </AppText>
        </View>
        <SkyIcon kind={sky.kind} size={62} thin label={t(sky.label)} />
      </View>
      <View style={styles.heroStats}>
        {num(near.wind_mph) ? (
          <Stat
            half
            label={t('wx.windMph')}
            value={`${bearing(near.wind_dir)} ${fmt(near.wind_mph)}`}
            extra={num(near.gust_mph) ? `${t('wx.gusts')} ${fmt(near.gust_mph)}` : ''}
          >
            {near.wind_mph ? <WindArrow from={near.wind_dir} size={14} /> : null}
          </Stat>
        ) : null}
        {num(near.pressure_hpa) ? (
          <Stat half label={t('wx.pressureInHg')} value={fmt(inHg(near.pressure_hpa), 2)} extra={pressureLine(pressureTrend(hours, Date.parse(near.time)))} />
        ) : null}
        {num(near.rain_chance) ? (
          <Stat
            half
            label={t('wx.rainChance')}
            value={`${fmt(near.rain_chance)}%`}
            extra={num(near.humidity) ? `${t('wx.humidity')} ${fmt(near.humidity)}%` : ''}
          />
        ) : null}
        {num(w.past_72h_rain_in) ? (
          <View style={styles.half}>
            <Stat
              label={snowed ? t('wx.rainSnowPast') : t('wx.rainPast')}
              value={`${fmt(w.past_72h_rain_in, 2)} in`}
              extra={snowed ? `${t('wx.snow')} ${fmt(w.past_72h_snow_in, 1)} in` : ''}
            />
            {days.length ? <RainBars days={days as Day[]} ctx={ctx} /> : null}
          </View>
        ) : null}
      </View>
      {c.point?.label ? (
        <Small>
          {c.regional ? t('wx.regionalPoint') : t('conditions.forecastPoint')}: {c.point.label}
        </Small>
      ) : null}
      <Warnings items={[...(c.cautions ?? []).filter(isEatWarning), ...(c.hazards ?? []).map(kit.degText)]} style={styles.hazard} />
      <Warnings items={(c.cautions ?? []).filter((x) => !isEatWarning(x)).map(kit.degText)} style={styles.caution} />
      <Warnings items={(c.alerts?.items ?? []).map((a) => `NWS ${a.event ?? ''}: ${a.headline ?? ''}`)} style={styles.hazard} />
      <Advice>{tips.join(' ')}</Advice>
    </View>
  );
}

/** Hazards and cautions, each with a coloured edge (.wx-hazard, .wx-caution). */
function Warnings({ items, style }: { items: string[]; style: StyleProp<TextStyle> }) {
  return items.map((text, i) => (
    <AppText key={i} style={[styles.warning, style]}>
      {serverText(text)}
    </AppText>
  ));
}

type Day = { day: string; rain_in: number; snow_in?: number };

/** Rain on each of the days before the trip: small bars under the 3-day total. */
function RainBars({ days, ctx }: { days: Day[]; ctx: Ctx }) {
  const top = Math.max(0.1, ...days.map((d) => d.rain_in));
  return (
    <View style={styles.rainDays}>
      {days.map((d) => (
        <View key={d.day} style={styles.rainDay}>
          <AppText style={styles.rainValue}>{fmt(d.rain_in, 2)}</AppText>
          <View style={styles.rainTrack}>
            <View style={[styles.rainBar, !!d.snow_in && styles.snowBar, { height: Math.max(2, (d.rain_in / top) * 30) }]} />
          </View>
          <AppText style={styles.rainName}>{ctx.kit.time(`${d.day}T12:00:00${ctx.kit.offset || 'Z'}`, { weekday: 'short' })}</AppText>
        </View>
      ))}
    </View>
  );
}

const COL = 46;

/** The strip's row heights: time, sky, temperature, rain chance, rain, wind, gust, humidity (.wx-col). */
const ROWS = [18, 26, 22, 18, 18, 20, 18, 18];

/** Every hour of the day, scrolling sideways with the labels fixed on the left; window hours highlighted. */
export function HourlyCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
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
        <View style={styles.labels}>
          {labels.map((l, i) => (
            <AppText key={l} style={[styles.cell, styles.label, { height: ROWS[i], lineHeight: ROWS[i] }]} numberOfLines={1}>
              {l}
            </AppText>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentOffset={{ x: Math.max(0, (win ? first : 6) * COL - 40), y: 0 }}>
          {hours.map((h) => {
            const sky = skyOf(h, sun);
            const wet = num(h.rain_chance) && h.rain_chance >= 30;
            const on = inWin(h);
            const text = (row: number, value: string, style?: StyleProp<TextStyle>) => (
              <AppText style={[styles.cell, { height: ROWS[row], lineHeight: ROWS[row] }, style]}>{value}</AppText>
            );
            return (
              <View key={h.time} style={[styles.col, on && { backgroundColor: Skin.soft }]}>
                {text(0, kit.time(h.time, { hour: 'numeric' }), [styles.label, on && { color: Skin.ink }])}
                <View style={[styles.center, { height: ROWS[1] }]}>
                  <SkyIcon kind={sky.kind} label={t(sky.label)} />
                </View>
                {text(2, `${fmt(kit.tv(h.temp_f))}°`, styles.temp)}
                {text(3, fmt(h.rain_chance), wet && styles.wet)}
                {text(4, fmt(h.rain_in, 2), h.rain_in ? styles.wet : styles.dim)}
                <View style={[styles.center, { height: ROWS[5] }]}>
                  {h.wind_mph ? <WindArrow from={h.wind_dir} /> : null}
                  <AppText style={styles.cell}>{fmt(h.wind_mph)}</AppText>
                </View>
                {text(6, fmt(h.gust_mph), styles.dim)}
                {text(7, fmt(h.humidity), styles.dim)}
              </View>
            );
          })}
        </ScrollView>
      </View>
      <Small>{t('wx.windKey')}</Small>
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
      {win ? (
        <View style={styles.key}>
          <View style={styles.swatch} />
          <Small>{t('wx.shaded')}</Small>
        </View>
      ) : null}
      <Sources rows={(ctx.spot.conditions?.sources ?? []).filter((s) => /open-meteo|weather\.gov/.test(s.url))} />
    </WxCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { backgroundColor: Skin.sky, borderRadius: round(24), padding: 16, gap: 10 },
  heroHead: { flexDirection: 'row', alignItems: 'center', columnGap: 10 },
  when: { fontSize: 13, lineHeight: 20, color: Skin.ink },
  heroMuted: { fontSize: 13, lineHeight: 20, color: WXK.muted },
  heroMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroTemp: { fontSize: 56, lineHeight: 60, fontWeight: Skin.heavy, letterSpacing: -2, color: WXK.text },
  heroSky: { fontSize: 17, lineHeight: 26, marginTop: 6, marginBottom: 2, color: WXK.text },
  heroStats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, borderTopWidth: 1, borderTopColor: Skin.line, paddingTop: 12 },
  half: { width: '50%' },
  warning: { borderLeftWidth: 3, paddingVertical: 6, paddingHorizontal: 12, fontSize: 13, lineHeight: 21 },
  hazard: { borderLeftColor: Skin.no, color: Skin.noText },
  caution: { borderLeftColor: Skin.unsure, color: Skin.unsureText },
  rainDays: { flexDirection: 'row', gap: 6, marginTop: 8, maxWidth: 150 },
  rainDay: { flex: 1, alignItems: 'center', gap: 3 },
  rainValue: { fontSize: 10.5, lineHeight: 16, fontWeight: '500', color: Skin.ink },
  rainName: { fontSize: 10, lineHeight: 15, color: WXK.muted },
  rainTrack: { height: 32, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: Skin.line },
  rainBar: { width: 16, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: WXC.rain },
  snowBar: { backgroundColor: Skin.peri },
  strip: { flexDirection: 'row', gap: 6 },
  labels: { borderRightWidth: 1, borderRightColor: WXK.line, paddingVertical: 6, paddingRight: 6, rowGap: 5 },
  col: { width: COL, alignItems: 'center', borderRadius: round(12), paddingVertical: 6, rowGap: 5 },
  cell: { fontSize: 12, color: WXK.text },
  label: { fontSize: 11, color: WXK.muted },
  temp: { fontSize: 14, fontWeight: '600' },
  wet: { color: WXC.rain },
  dim: { color: WXK.muted },
  center: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 8, borderRadius: 2, backgroundColor: Skin.soft },
});
