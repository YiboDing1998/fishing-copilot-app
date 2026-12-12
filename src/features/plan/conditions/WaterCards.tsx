/**
 * Water and sky cards of the conditions tab (the web app's wx_cards.js): river gauge, water-quality sensors and reports,
 * tide, waves, sun & moon. Each returns null when its data was not collected, so a spot never shows a made-up card.
 */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import type { TimedPoint } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { Quote } from '../components/bits';
import { moonDay, seriesTrend, solunar, tideAt, type SeriesTrend, fmt, num } from './wx-logic';
import { BigReading, MoonGlyph, Pill, Small, Sources, Stat, Tabs, WxCard, WXC, wxStyles, type Ctx } from './wx';
import { WxChart } from './WxChart';

const DAY = 86_400_000;
const RIVER_KEYS = ['flow', 'stage', 'water_temp'];

function useTrendText() {
  const { t } = useTranslation();
  return (tr: SeriesTrend | null) => (tr ? `${t(`wx.flowTrend.${tr.direction}`)} · ${tr.hours} h ${tr.pct > 0 ? '+' : ''}${tr.pct}%` : '');
}
const trendColor = (tr: SeriesTrend | null) => (tr?.direction === 'rising' ? WXC.temp : tr?.direction === 'falling' ? WXC.wind : WXC.flow);

export function RiverCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const trendText = useTrendText();
  const { kit } = ctx;
  const r = ctx.spot.conditions?.river;
  const raw = r?.series ?? {};
  const isF = (k: string) => k === 'water_temp' && /F/.test(raw[k]?.unit ?? '');
  const conv = (k: string, pts: TimedPoint[]) => (isF(k) ? pts.map((p) => ({ ...p, value: kit.tv(p.value) ?? p.value })) : pts);
  const keys = Object.keys(raw)
    .filter((k) => raw[k].points.length)
    .sort((a, b) => (RIVER_KEYS.indexOf(a) + 1 || 9) - (RIVER_KEYS.indexOf(b) + 1 || 9));
  const [key, setKey] = useState<string | null>(null);
  const [span, setSpan] = useState<'points' | 'week'>('points');
  if (!r || !keys.length) return null;
  const name = (k: string) => t(`wx.series.${k}`, { defaultValue: k });
  const unitOf = (k: string) => (isF(k) ? kit.deg : (raw[k].unit ?? ''));
  const digits = (k: string) => (k === 'flow' ? 0 : 1);
  const lead = keys[0];
  const leadPts = conv(lead, raw[lead].points);
  const leadTrend = lead === 'water_temp' ? null : seriesTrend(raw[lead].points);
  const shown = key ?? lead;
  const week = raw[shown].week?.length ? conv(shown, raw[shown].week!) : null;
  const rows = span === 'week' && week ? week : conv(shown, raw[shown].points);

  return (
    <WxCard title={t('wx.river')} note={t('wx.riverNote')}>
      <Small>
        USGS {r.station_id} · {r.station}
        {r.distance_km ? ` · ${t('wx.fromSpot', { km: r.distance_km })}` : ''}
      </Small>
      <BigReading
        value={fmt(leadPts[leadPts.length - 1].value, digits(lead))}
        unit={`${unitOf(lead)} · ${name(lead)}`}
        pill={trendText(leadTrend) || undefined}
        pillColor={trendColor(leadTrend)}
      />
      {keys.length > 1 ? <Tabs options={keys.map((k) => [k, name(k)])} value={shown} onPick={setKey} /> : null}
      {keys.some((k) => raw[k].week?.length) ? (
        <Tabs
          options={[
            ['points', t('wx.h48')],
            ['week', t('wx.d7')],
          ]}
          value={span}
          onPick={setSpan}
        />
      ) : null}
      <WxChart
        key={`${shown}-${span}`}
        series={[{ rows, label: name(shown), color: shown === 'water_temp' ? WXC.temp : WXC.flow }]}
        unit={unitOf(shown)}
        digits={digits(shown)}
        observed
        height={130}
        days={span === 'week' && !!week}
        kit={kit}
      />
      <View style={wxStyles.stats}>
        {keys.map((k) => {
          const pts = conv(k, raw[k].points);
          const p = pts[pts.length - 1];
          let extra = '';
          if (k === 'water_temp') {
            // a temperature changes by degrees, not by percent
            const target = Date.parse(p.time) - DAY;
            const ago = pts.reduce((best, q) => (Math.abs(Date.parse(q.time) - target) < Math.abs(Date.parse(best.time) - target) ? q : best), pts[0]);
            if (ago !== p)
              extra = `${Math.round((Date.parse(p.time) - Date.parse(ago.time)) / 3_600_000)} h ${p.value >= ago.value ? '+' : ''}${fmt(p.value - ago.value, 1)}°`;
          } else extra = trendText(seriesTrend(raw[k].points));
          return <Stat key={k} label={name(k)} value={`${fmt(p.value, digits(k))} ${unitOf(k)}`} extra={extra} />;
        })}
      </View>
      <AppText variant="small">{t('wx.riverAdvice')}</AppText>
      <Sources rows={r.sources} />
    </WxCard>
  );
}

const ALERT_KINDS = ['toxic_algae', 'bacteria_or_sewage', 'spill_or_contamination'];

export function WaterQualityCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { kit } = ctx;
  const measured = ctx.spot.conditions?.water_quality;
  const wq = ctx.state.water_quality?.spot_id === ctx.spot.id ? ctx.state.water_quality : null;
  if (!measured && !wq) return null;
  return (
    <WxCard title={t('wx.water')} note={t('wx.waterNote')}>
      {wq ? (
        <>
          <View style={wxStyles.stats}>
            <Stat label={t('wx.clarity')} value={t(`wx.clarityKind.${wq.clarity ?? 'unknown'}`, { defaultValue: wq.clarity })} />
            <Stat label={t('wx.alerts')} value={wq.cautions?.length ? t('wx.alertsCount', { count: wq.cautions.length }) : t('wx.noneFound')} />
          </View>
          {wq.summary ? <AppText variant="small">{wq.summary}</AppText> : null}
          {(wq.cautions ?? []).map((c, i) => (
            <AppText key={i} variant="small" tone="warn">
              ⚠ {c}
            </AppText>
          ))}
        </>
      ) : null}
      {measured ? (
        <>
          <Small>
            USGS {measured.station_id} · {measured.station}
            {measured.distance_km ? ` · ${t('wx.fromSpot', { km: measured.distance_km })}` : ''}
          </Small>
          <View style={styles.gauges}>
            {Object.entries(measured.readings ?? {}).map(([k, r]) => {
              const temp = k === 'water_temp';
              const tv = (v?: number) => (temp ? kit.tv(v) : num(v) ? v : null);
              const lo = tv(r.min_7d);
              const hi = tv(r.max_7d);
              const now = tv(r.latest);
              return (
                <View key={k} style={[styles.gauge, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <AppText variant="tiny" tone="secondary">
                    {t(`wx.wq.${k}`, { defaultValue: k })}
                  </AppText>
                  <AppText variant="h3">
                    {fmt(now, temp ? 0 : 1)} {temp ? kit.deg : (r.unit ?? '')}
                  </AppText>
                  {num(lo) && num(hi) && num(now) && hi > lo ? (
                    // where today sits in the last 7 days
                    <View style={[styles.range, { backgroundColor: colors.border }]}>
                      <View
                        style={[styles.rangeDot, { left: `${Math.max(0, Math.min(100, ((now - lo) / (hi - lo)) * 100))}%`, backgroundColor: colors.text }]}
                      />
                    </View>
                  ) : null}
                  <AppText variant="tiny" tone="secondary">
                    {t('wx.d7')} {fmt(lo, 1)}–{fmt(hi, 1)}
                  </AppText>
                </View>
              );
            })}
          </View>
          {(wq?.measured_notes ?? []).map((n, i) => (
            <Small key={i}>{kit.degText(n)}</Small>
          ))}
          <Sources rows={measured.sources} />
        </>
      ) : (
        <Small>{t('wx.noSensor')}</Small>
      )}
      {wq?.findings?.length ? (
        <View style={styles.findings}>
          {wq.findings.map((f, i) => (
            <View key={i} style={styles.finding}>
              <View style={wxStyles.row}>
                <Badge label={t(`wx.wqKind.${f.kind}`, { defaultValue: f.kind })} tone={ALERT_KINDS.includes(f.kind) ? 'bad' : 'muted'} />
                {f.status ? <Badge label={t(`wx.wqStatus.${f.status}`, { defaultValue: f.status })} tone={f.status === 'active' ? 'warn' : 'muted'} /> : null}
                {f.official ? <Badge label={t('wx.official')} tone="ok" /> : null}
                <Small>{f.date || t('wx.dateUnknown')}</Small>
              </View>
              {f.summary ? <AppText variant="small">{f.summary}</AppText> : null}
              <Quote text={f.quote} url={f.url} />
            </View>
          ))}
        </View>
      ) : wq ? (
        <Small>{t('wx.noAdvisories')}</Small>
      ) : null}
    </WxCard>
  );
}

export function TideCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { kit, win } = ctx;
  const tide = ctx.spot.conditions?.tide;
  if (!tide) return null;
  const stamp = (v: string) => v.replace(' ', 'T') + (kit.offset || '');
  const events = tide.events.map((e) => ({ ...e, time: stamp(e.time) }));
  const hourly = (tide.hourly ?? []).filter((p) => num(p.height_ft)).map((p) => ({ time: stamp(p.time), value: p.height_ft as number }));
  const at = win?.start;
  const now = num(at) ? tideAt(events, at) : null;
  if (now && num(at) && hourly.length > 1) {
    // NOAA's own hourly heights around that moment, read straight across
    const i = hourly.findIndex((p) => Date.parse(p.time) > at);
    if (i > 0) {
      const a = hourly[i - 1];
      const b = hourly[i];
      now.height = a.value + ((b.value - a.value) * (at - Date.parse(a.time))) / (Date.parse(b.time) - Date.parse(a.time));
    }
  }
  const marks = events.map((e) => ({ time: e.time, label: e.type === 'High' ? t('wx.hShort') : t('wx.lShort') }));
  let rows = hourly;
  if (hourly.length < 2 && events.length >= 2) {
    // the curve is drawn only between NOAA's own highs and lows, every 15 minutes
    rows = [];
    const first = Date.parse(events[0].time);
    const last = Date.parse(events[events.length - 1].time);
    for (let ms = first; ms <= last; ms += 900_000) {
      const p = tideAt(events, ms);
      if (p) rows.push({ time: new Date(ms).toISOString(), value: p.height });
    }
  }
  return (
    <WxCard title={t('wx.tide')} note={t('wx.tideNote')}>
      <Small>
        NOAA {tide.station_id} · {tide.station}
        {tide.distance_km ? ` · ${tide.distance_km} km` : ''}
      </Small>
      {now ? (
        <BigReading
          value={fmt(now.height, 1)}
          unit={`ft · ${t('wx.atWindow')}`}
          pill={`${now.rising ? t('wx.incoming') : t('wx.outgoing')} · ${now.next.h > now.from.h ? t('wx.highTide') : t('wx.lowTide')} ${kit.time(now.next.t)}`}
          pillColor={WXC.tide}
        />
      ) : null}
      {rows.length > 1 ? (
        <>
          <WxChart series={[{ rows, label: t('wx.tide'), color: WXC.tide }]} unit="ft" digits={1} window={win} height={130} marks={marks} kit={kit} />
          <Small>{hourly.length > 1 ? t('wx.tideHourly') : t('wx.tideCurve')}</Small>
        </>
      ) : null}
      <View style={wxStyles.row}>
        {events.map((e, i) => (
          <View key={i} style={[styles.tideChip, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            <AppText variant="small">
              <AppText variant="small" style={{ color: WXC.tide, fontWeight: '600' }}>
                {e.type === 'High' ? t('wx.highTide') : t('wx.lowTide')}
              </AppText>{' '}
              {kit.time(e.time)} · {fmt(e.height_ft, 1)} ft
            </AppText>
          </View>
        ))}
      </View>
      <AppText variant="small">{t('wx.tideAdvice')}</AppText>
      <Sources rows={tide.sources} />
    </WxCard>
  );
}

export function WavesCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const { kit, win } = ctx;
  const w = ctx.spot.conditions?.waves;
  const hours = w?.hours ?? [];
  if (!w || !hours.length) return null;
  const swells = hours.map((h) => h.swell_ft).filter(num);
  const periods = hours.map((h) => h.swell_period_s).filter(num);
  const sea = hours.filter((h) => num(h.sst_f));
  const at = win?.start;
  const near = sea.length ? sea.reduce((b, h) => (num(at) && Math.abs(Date.parse(h.time) - at) < Math.abs(Date.parse(b.time) - at) ? h : b), sea[0]) : null;
  const seaVals = sea.map((h) => kit.tv(h.sst_f)).filter(num);
  return (
    <WxCard title={t('wx.waves')} note={t('wx.wavesNote')}>
      <View style={wxStyles.stats}>
        <Stat label={t('wx.maxWave')} value={`${fmt(Math.max(...hours.map((h) => h.wave_ft ?? 0)), 1)} ft`} />
        {swells.length ? <Stat label={t('wx.maxSwell')} value={`${fmt(Math.max(...swells), 1)} ft`} /> : null}
        {periods.length ? <Stat label={t('wx.swellPeriod')} value={`${fmt(Math.max(...periods))} s`} /> : null}
        {near ? (
          <Stat
            label={t('wx.seaTemp')}
            value={`${fmt(kit.tv(near.sst_f))}${kit.deg}`}
            extra={seaVals.length > 1 ? `${t('wx.day')} ${fmt(Math.min(...seaVals))}–${fmt(Math.max(...seaVals))}°` : ''}
          />
        ) : null}
      </View>
      <WxChart
        series={[
          { rows: hours.map((h) => ({ time: h.time, value: h.wave_ft })), label: t('wx.wave'), color: WXC.wave },
          { rows: hours.map((h) => ({ time: h.time, value: h.swell_ft })), label: t('wx.swell'), color: WXC.swell, dashed: true },
        ]}
        unit="ft"
        digits={1}
        window={win}
        height={130}
        kit={kit}
      />
      <Sources rows={w.sources} />
    </WxCard>
  );
}

/** Sun & moon: a 24-hour strip with night shaded, the moon's path, solunar periods, and the times as text. */
export function SkyCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const { kit, win } = ctx;
  const w = ctx.spot.conditions?.weather ?? {};
  const moonInfo = w.moon;
  const moon = moonDay(ctx.ymd, kit.offset, ctx.lat, ctx.lon);
  const periods = solunar(moon);
  const rise = Date.parse(w.sun?.sunrise ?? '');
  const set = Date.parse(w.sun?.sunset ?? '');
  if (!Number.isFinite(rise) && !moonInfo && !moon) return null;
  const start = Date.parse(`${ctx.ymd}T00:00:00${kit.offset || 'Z'}`);
  const x = (ms: number) => ((ms - start) / DAY) * width;
  const y = (alt: number) => 40 - (alt / 90) * 34;
  const mins = Math.round((set - rise) / 60_000);
  return (
    <WxCard title={t('wx.sunMoon')}>
      <View style={wxStyles.row}>
        {Number.isFinite(rise) ? (
          <Small>
            ☀︎↑ {t('conditions.sunrise')} {kit.time(rise)}
          </Small>
        ) : null}
        {Number.isFinite(set) ? (
          <Small>
            ☀︎↓ {t('conditions.sunset')} {kit.time(set)}
          </Small>
        ) : null}
        {Number.isFinite(rise) && Number.isFinite(set) ? <Small>{t('wx.daylight', { h: Math.floor(mins / 60), m: mins % 60 })}</Small> : null}
      </View>
      {moon ? (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <Svg width={width} height={64}>
              {Number.isFinite(rise) ? <Rect x={0} y={4} width={Math.max(0, x(rise))} height={52} fill={withAlpha(colors.background, 0.9)} /> : null}
              {Number.isFinite(set) ? <Rect x={x(set)} y={4} width={Math.max(0, width - x(set))} height={52} fill={withAlpha(colors.background, 0.9)} /> : null}
              {win ? <Rect x={x(win.start)} y={4} width={Math.max(2, x(win.end) - x(win.start))} height={52} fill={withAlpha(colors.accent, 0.16)} /> : null}
              {periods.map((p, i) => (
                <Rect
                  key={i}
                  x={x(Math.max(start, p.start))}
                  y={58}
                  width={Math.max(2, x(Math.min(start + DAY, p.end)) - x(Math.max(start, p.start)))}
                  height={5}
                  rx={2.5}
                  fill={p.kind === 'major' ? WXC.sun : withAlpha(WXC.sun, 0.5)}
                />
              ))}
              <Line x1={0} x2={width} y1={40} y2={40} stroke={colors.border} />
              <Path
                d={moon.path.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(Math.max(-12, p.alt)).toFixed(1)}`).join(' ')}
                stroke={WXC.moon}
                strokeWidth={1.6}
                fill="none"
              />
            </Svg>
          ) : null}
          <View style={styles.axis}>
            {[0, 6, 12, 18, 24].map((hh) => (
              <AppText key={hh} variant="tiny" tone="secondary">
                {kit.time(start + hh * 3_600_000, { hour: 'numeric' })}
              </AppText>
            ))}
          </View>
        </View>
      ) : null}
      <View style={styles.moonFacts}>
        {moonInfo ? (
          <View style={styles.moonPhase}>
            <MoonGlyph illumination={moonInfo.illumination} phase={moonInfo.phase} size={38} />
            <AppText variant="small">
              {moonInfo.phase} · {t('wx.lit', { n: moonInfo.illumination ?? 0 })}
            </AppText>
          </View>
        ) : null}
        {moon ? (
          <View>
            <Small>
              {t('wx.moonrise')} {moon.rise ? kit.time(moon.rise) : t('wx.noneToday')}
            </Small>
            <Small>
              {t('wx.moonset')} {moon.set ? kit.time(moon.set) : t('wx.noneToday')}
            </Small>
          </View>
        ) : null}
      </View>
      {periods.length ? (
        <>
          <View style={wxStyles.row}>
            {periods.map((p, i) => (
              <Pill
                key={i}
                text={`${p.kind === 'major' ? t('wx.major') : t('wx.minor')} ${kit.time(p.start)}–${kit.time(p.end)}`}
                color={p.kind === 'major' ? WXC.sun : colors.textSecondary}
              />
            ))}
          </View>
          <Small>{t('wx.solunarNote')}</Small>
        </>
      ) : null}
    </WxCard>
  );
}

const styles = StyleSheet.create({
  gauges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gauge: { flexBasis: '47%', flexGrow: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.md, padding: 10, gap: 4 },
  range: { height: 4, borderRadius: 2, marginVertical: 4 },
  rangeDot: { position: 'absolute', top: -3, width: 10, height: 10, marginLeft: -5, borderRadius: 5 },
  findings: { gap: Spacing.md },
  finding: { gap: 6 },
  tideChip: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  moonFacts: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, flexWrap: 'wrap' },
  moonPhase: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
