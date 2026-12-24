/**
 * Water and sky cards of the conditions tab (the web app's wx_cards.js): river gauge, water-quality sensors and reports,
 * tide, waves, sun & moon. Each returns null when its data was not collected, so a spot never shows a made-up card.
 */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import type { TimedPoint } from '@/services/api/plan-types';
import { Skin, withAlpha, round } from '@/theme';
import { Clamp, FcBadge, Fold, Muted, Quote } from '../components/bits';
import { moonDay, seriesTrend, solunar, tideAt, type SeriesTrend, fmt, num } from './wx-logic';
import { Advice, BigReading, MoonGlyph, SkyIcon, Small, Sources, Stat, Tabs, WxCard, WXC, WXK, wxStyles, type Ctx } from './wx';
import { WxChart } from './WxChart';

const DAY = 86_400_000;
const RIVER_KEYS = ['flow', 'stage', 'water_temp'];

function useTrendText() {
  const { t } = useTranslation();
  return (tr: SeriesTrend | null) => (tr ? `${t(`wx.flowTrend.${tr.direction}`)} · ${tr.hours} h ${tr.pct > 0 ? '+' : ''}${tr.pct}%` : '');
}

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
        trend={leadTrend?.direction}
      />
      {keys.length > 1 ? <Tabs options={keys.map((k) => [k, name(k)])} value={shown} onPick={setKey} /> : null}
      {keys.some((k) => raw[k].week?.length) ? (
        <Tabs
          small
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
      <Advice>{t('wx.riverAdvice')}</Advice>
      <Sources rows={r.sources} />
    </WxCard>
  );
}

const SERIOUS = ['toxic_algae', 'bacteria_or_sewage', 'spill_or_contamination'];
/** Owner 12/18: a finding's color says what it found: red only for a problem in effect now, amber for a recent one or a
 *  health advisory, green for "checked, no problem", grey for background. */
const findingTone = (f: { kind: string; status?: string }) =>
  f.status === 'clear' ? 'ok' : f.status === 'past' ? 'muted' : f.status === 'active' && SERIOUS.includes(f.kind) ? 'bad' : 'warn';

export function WaterQualityCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
  const { kit } = ctx;
  const measured = ctx.spot.conditions?.water_quality;
  const wq = ctx.state.water_quality?.spot_id === ctx.spot.id ? ctx.state.water_quality : null;
  if (!measured && !wq) return null;
  return (
    <WxCard title={t('wx.water')} note={t('wx.waterNote')}>
      {wq ? (
        <>
          <View style={styles.answers}>
            <Answer
              label={t('wx.clarity')}
              value={t(`wx.clarityKind.${wq.clarity ?? 'unknown'}`, { defaultValue: wq.clarity })}
              color={wq.clarity === 'clear' ? Skin.ink : wq.clarity === 'muddy' ? Skin.unsureText : Skin.ink}
            />
            <Answer
              label={t('wx.alerts')}
              value={wq.cautions?.length ? t('wx.alertsCount', { count: wq.cautions.length }) : t('wx.noneFound')}
              color={wq.cautions?.length ? Skin.noText : Skin.ink}
            />
          </View>
          <Clamp text={wq.summary} lines={2} style={styles.summary} />
          {(wq.cautions ?? []).map((c, i) => (
            <AppText key={i} style={styles.caution}>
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
                <View key={k} style={styles.gauge}>
                  <Stat label={t(`wx.wq.${k}`, { defaultValue: k })} value={`${fmt(now, temp ? 0 : 1)} ${temp ? kit.deg : (r.unit ?? '')}`} />
                  {num(lo) && num(hi) && num(now) && hi > lo ? (
                    // where today sits in the last 7 days
                    <LinearGradient colors={[Skin.sky, Skin.peri]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.range}>
                      <View style={[styles.rangeDot, { left: `${Math.max(0, Math.min(100, ((now - lo) / (hi - lo)) * 100))}%` }]} />
                    </LinearGradient>
                  ) : null}
                  <Small>
                    {t('wx.d7')} {fmt(lo, 1)}–{fmt(hi, 1)}
                  </Small>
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
                <FcBadge label={t(`wx.wqKind.${f.kind}`, { defaultValue: f.kind })} />
                {f.status ? <FcBadge label={t(`wx.wqStatus.${f.status}`, { defaultValue: f.status })} tone={findingTone(f)} /> : null}
                <Muted>{f.date || t('wx.dateUnknown')}</Muted>
                {f.official ? <FcBadge label={t('wx.official')} tone="ok" /> : null}
              </View>
              <Clamp text={f.summary} lines={2} />
              {f.quote ? (
                <Fold title={t('wx.sourceText')}>
                  <Quote text={f.quote} url={f.url} />
                </Fold>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </WxCard>
  );
}

/** One answer about the water in its own box (.wx-wq-tile). */
function Answer({ label, value, color }: { label: string; value?: string; color: string }) {
  return (
    <View style={styles.answer}>
      <Small>{label}</Small>
      <AppText style={[styles.answerText, { color }]}>{value}</AppText>
    </View>
  );
}

export function TideCard({ ctx }: { ctx: Ctx }) {
  const { t } = useTranslation();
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
          trend={now.rising ? 'rising' : 'falling'}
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
          <View key={i} style={styles.tideChip}>
            <AppText style={styles.fact}>
              <AppText style={[styles.fact, { color: WXC.tide, fontWeight: '600' }]}>{e.type === 'High' ? t('wx.highTide') : t('wx.lowTide')}</AppText>{' '}
              {kit.time(e.time)} · {fmt(e.height_ft, 1)} ft
            </AppText>
          </View>
        ))}
      </View>
      <Advice>{t('wx.tideAdvice')}</Advice>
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
      <View style={styles.skyTop}>
        {Number.isFinite(rise) ? (
          <View style={styles.skyItem}>
            <SkyIcon kind="sunrise" />
            <AppText style={styles.skyText}>
              {t('conditions.sunrise')} {kit.time(rise)}
            </AppText>
          </View>
        ) : null}
        {Number.isFinite(set) ? (
          <View style={styles.skyItem}>
            <SkyIcon kind="sunset" />
            <AppText style={styles.skyText}>
              {t('conditions.sunset')} {kit.time(set)}
            </AppText>
          </View>
        ) : null}
        {Number.isFinite(rise) && Number.isFinite(set) ? (
          <AppText style={[styles.skyText, { color: WXK.muted }]}>{t('wx.daylight', { h: Math.floor(mins / 60), m: mins % 60 })}</AppText>
        ) : null}
      </View>
      {moon ? (
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <Svg width={width} height={64}>
              {Number.isFinite(rise) ? <Rect x={0} y={4} width={Math.max(0, x(rise))} height={52} fill={Skin.line} /> : null}
              {Number.isFinite(set) ? <Rect x={x(set)} y={4} width={Math.max(0, width - x(set))} height={52} fill={Skin.line} /> : null}
              {win ? <Rect x={x(win.start)} y={4} width={Math.max(2, x(win.end) - x(win.start))} height={52} fill={WXK.band} /> : null}
              {periods.map((p, i) => (
                <Rect
                  key={i}
                  x={x(Math.max(start, p.start))}
                  y={58}
                  width={Math.max(2, x(Math.min(start + DAY, p.end)) - x(Math.max(start, p.start)))}
                  height={5}
                  rx={2.5}
                  fill={p.kind === 'major' ? WXC.press : withAlpha(WXC.press, 0.45)}
                />
              ))}
              <Line x1={0} x2={width} y1={40} y2={40} stroke={Skin.line} />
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
              <AppText key={hh} style={styles.axisText}>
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
            <AppText style={styles.skyText}>
              {moonInfo.phase} · {t('wx.lit', { n: moonInfo.illumination ?? 0 })}
            </AppText>
          </View>
        ) : null}
        {moon ? (
          <View style={styles.moonTimes}>
            <AppText style={styles.skyText}>
              {t('wx.moonrise')} {moon.rise ? kit.time(moon.rise) : t('wx.noneToday')}
            </AppText>
            <AppText style={styles.skyText}>
              {t('wx.moonset')} {moon.set ? kit.time(moon.set) : t('wx.noneToday')}
            </AppText>
          </View>
        ) : null}
      </View>
      {periods.length ? (
        <>
          <View style={wxStyles.row}>
            {periods.map((p, i) => (
              <AppText key={i} style={[styles.solunar, p.kind === 'minor' && styles.minor]}>
                {`${p.kind === 'major' ? t('wx.major') : t('wx.minor')} ${kit.time(p.start)}–${kit.time(p.end)}`}
              </AppText>
            ))}
          </View>
          <Small>{t('wx.solunarNote')}</Small>
        </>
      ) : null}
    </WxCard>
  );
}

const styles = StyleSheet.create({
  answers: { flexDirection: 'row', gap: 8 },
  answer: { flex: 1, borderWidth: 1, borderColor: WXK.line, borderRadius: round(12), paddingVertical: 9, paddingHorizontal: 12, backgroundColor: Skin.soft },
  answerText: { fontSize: 17, lineHeight: 26, fontWeight: '600' },
  summary: { fontSize: 13, color: WXK.soft },
  caution: { color: Skin.unsureText, fontSize: 14, lineHeight: 22 },
  gauges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gauge: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Skin.card,
    borderWidth: 1,
    borderColor: WXK.line,
    borderRadius: round(14),
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  range: { height: 5, borderRadius: 3, marginTop: 8, marginBottom: 4 },
  rangeDot: {
    position: 'absolute',
    top: -2.5,
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: WXK.card,
    backgroundColor: WXK.text,
  },
  findings: { gap: 12 },
  finding: { gap: 6, borderTopWidth: 1, borderTopColor: Skin.line, paddingTop: 10 },
  tideChip: { backgroundColor: Skin.card, borderWidth: 1, borderColor: WXK.line, borderRadius: round(99), paddingHorizontal: 10, paddingVertical: 4 },
  fact: { fontSize: 12, lineHeight: 18 },
  skyTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 18, rowGap: 6 },
  skyItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  skyText: { fontSize: 13, lineHeight: 20, color: WXK.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  axisText: { fontSize: 10, lineHeight: 15, color: Skin.grey },
  moonFacts: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 22, rowGap: 10 },
  moonPhase: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  moonTimes: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  solunar: {
    fontSize: 12,
    lineHeight: 18,
    borderRadius: round(12),
    overflow: 'hidden',
    paddingVertical: 3,
    paddingHorizontal: 10,
    backgroundColor: Skin.soft,
    color: WXC.press,
  },
  minor: { backgroundColor: Skin.soft, color: Skin.grey },
});
