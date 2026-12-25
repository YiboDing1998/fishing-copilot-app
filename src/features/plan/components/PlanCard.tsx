import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Scale, TriangleAlert } from 'lucide-react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import type { Candidate, HourlyWeather, Job } from '@/services/api/plan-types';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { SkyIcon, skyOf } from '../conditions/wx';
import { nearHour } from '../conditions/WeatherCards';
import { bearing, fmt, num, windowMs, wxKit } from '../conditions/wx-logic';
import { STAGES, STATUS, verdictOf } from '../labels';
import { useJobPolling } from '../useJobPolling';
import { plainRule } from './OverviewTab';

const NOT_PLAN = new Set(['answered', 'clarify', 'digest']);
const ACTIVE = new Set(['queued', 'running']);
// The verdict tile takes its colour from the verdict; the type on it is ink.
const VERDICT_BLOCK = { go: Block.lime, ok: Block.lime, warn: '#FFC94A', bad: Block.coral, muted: '#D3D6DF' } as const;
// Hills in the spot pictures: two steps between the periwinkle sky and the cobalt water.
const FAR_HILL = '#7E90FF';
const NEAR_HILL = '#5068FF';
// The card is a white tile; its blocks sit this far inside it.
const INSET = 6;
const byRank = (a: Candidate, b: Candidate) => (a.rank ?? 99) - (b.rank ?? 99);

/** The plan behind a "#/c/<id>" link: its latest research job, followed while it runs. */
function usePlan(id: string): { state: 'loading' } | { state: 'none' } | { state: 'ready'; job: Job } {
  const [plan, setPlan] = useState<Job | 'none' | null>(null);
  useEffect(() => {
    let alive = true;
    plansApi.get(id).then(
      ({ conversation, jobs }) => {
        if (!alive) return;
        const jid = [...conversation.messages]
          .reverse()
          .map((m) => m.job_id)
          .find((j) => j && jobs[j] && !NOT_PLAN.has(jobs[j].status));
        setPlan(jid ? jobs[jid] : 'none');
      },
      () => alive && setPlan('none'),
    );
    return () => {
      alive = false;
    };
  }, [id]);
  const running = plan && plan !== 'none' && ACTIVE.has(plan.status) ? plan.id : null;
  const { job: live } = useJobPolling(running, setPlan);
  if (!plan) return { state: 'loading' };
  if (plan === 'none') return { state: 'none' };
  return { state: 'ready', job: live ?? plan };
}

/**
 * A plan Echo made or updated: a white tile holding colour blocks. The verdict block (verdict, best window, air /
 * wind / water / sunrise, the day's hours with the window in ink), the spots as illustrated cards, the first warning
 * and the rule, the rig, and a button to the full plan. While the plan is still being made it shows the steps.
 */
export function PlanCard({ id, fallback }: { id: string; fallback: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const plan = usePlan(id);
  const open = () => router.push({ pathname: '/spot/[id]', params: { id } });

  if (plan.state === 'loading')
    return (
      <View style={[styles.card, styles.loading, { backgroundColor: colors.surface }]}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  if (plan.state === 'none')
    return (
      <Pressable onPress={open} accessibilityRole="button" style={[styles.simple, { backgroundColor: colors.surface }]}>
        <Text style={[styles.flex, styles.simpleText, { color: colors.text }]}>{fallback}</Text>
        <Text style={[styles.simpleText, { color: colors.accentText }]}>{t('planCard.open')} ›</Text>
      </Pressable>
    );

  const job = plan.job;
  const s = job.state;
  const trip = s.trip ?? {};
  const where = trip.waterbody || trip.location || '';
  const date = trip.date ? dayLabel(trip.date, { weekday: 'short', month: 'short', day: 'numeric' }) : '';

  if (ACTIVE.has(job.status) || !s.recommendation) {
    const done = new Set(s.done_stages ?? []);
    const current = s.phase === 'intake' ? 'intake' : s.stage;
    const step = Math.min(STAGES.length, done.size + 1);
    const making = ACTIVE.has(job.status);
    return (
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <View style={[styles.hero, styles.making]}>
          <Text style={[styles.kicker, styles.onCobaltDim]}>{[making ? t('planCard.making') : t('planCard.unfinished'), date].filter(Boolean).join(' · ')}</Text>
          <Text style={[styles.big, styles.onCobalt]} numberOfLines={2}>
            {where || t('planCard.newPlan')}
          </Text>
          {trip.species ? <Text style={[styles.line, styles.onCobalt]}>{trip.species}</Text> : null}
          <View style={styles.steps}>
            {STAGES.map((k) => (
              <View key={k} style={[styles.stepBar, { backgroundColor: done.has(k) ? Block.lime : k === current && making ? '#FFFFFF' : 'rgba(255, 255, 255, 0.24)' }]} />
            ))}
          </View>
          {making ? (
            <View style={styles.row}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={[styles.line, styles.onCobalt]}>{t('planCard.step', { n: step, total: STAGES.length, stage: t(`stage.${current ?? 'intake'}`) })}</Text>
            </View>
          ) : null}
        </View>
        <OpenButton label={making ? t('planCard.watch') : t('planCard.open')} onPress={open} />
      </View>
    );
  }
  return <ReadyCard job={job} where={where} date={date} onOpen={open} />;
}

function ReadyCard({ job, where, date, onOpen }: { job: Job; where: string; date: string; onOpen: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const unit = useResearchPrefs((p) => p.tempUnit);
  const s = job.state;
  const rec = s.recommendation ?? {};
  const v = verdictOf(rec.kind);
  const cands = [...(s.candidates ?? [])].sort(byRank);
  const primary = cands.find((c) => c.id === rec.primary_id);
  const spots = (primary ? [primary, ...cands.filter((c) => c !== primary)] : cands).slice(0, 3);
  const lead = primary ?? cands[0];
  const c = lead?.conditions ?? {};
  const hours = c.weather?.hours ?? [];
  const offset = hours[0]?.time.slice(16) ?? '';
  const kit = wxKit(unit, offset);
  const win = hours.length ? windowMs(s, offset) : null;
  const near = hours.length ? nearHour({ win, hours }) : null;
  const water = lead ? waterTempF(lead, near) : null;
  const stats = near
    ? [
        { value: `${fmt(kit.tv(near.temp_f))}°`, label: t('planCard.air') },
        { value: `${bearing(near.wind_dir)} ${fmt(near.wind_mph)}`.trim(), label: t('planCard.wind') },
        num(water)
          ? { value: `${fmt(kit.tv(water))}°`, label: t('planCard.water') }
          : { value: `${fmt(near.rain_chance)}%`, label: t('planCard.rain') },
        { value: c.weather?.sun?.sunrise ? kit.time(c.weather.sun.sunrise) : '—', label: t('planCard.sunrise') },
      ]
    : [];
  const day = hours.filter((h) => {
    const hr = Number(h.time.slice(11, 13));
    return hr >= 5 && hr <= 22;
  });
  const temps = day.map((h) => h.temp_f).filter(num);
  const lo = Math.min(...temps);
  const span = Math.max(...temps) - lo || 1;
  const warnings = [...(c.hazards ?? []), ...(c.cautions ?? [])].map(kit.degText);
  const rule = lead?.regulation ? plainRule(lead.regulation, 'species_rule_summary') : '';
  const rig = s.setup?.components ?? [];
  const tileW = spots.length > 1 ? 190 : width - Spacing.md * 2 - 2 * INSET;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${t(v.key)} ${where}`}>
        <View style={[styles.hero, { backgroundColor: VERDICT_BLOCK[v.tone] }]}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.kicker} numberOfLines={1}>
                {[t('planCard.plan'), date, s.trip?.species].filter(Boolean).join(' · ')}
              </Text>
              <Text style={styles.big}>{t(v.key)}</Text>
              <Text style={styles.line}>
                {rec.window ? t('planCard.window', { start: rec.window.start, end: rec.window.end }) : where}
              </Text>
            </View>
            {near ? <SkyIcon kind={skyOf(near, c.weather?.sun).kind} size={44} /> : null}
          </View>
          {stats.length ? (
            <View style={styles.stats}>
              {stats.map((x, i) => (
                <View key={x.label} style={[styles.stat, i ? styles.statRule : null]}>
                  <Text style={styles.statValue} numberOfLines={1}>
                    {x.value}
                  </Text>
                  <Text style={styles.statLabel} numberOfLines={1}>
                    {x.label}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          {temps.length > 3 ? (
            <>
              <View style={styles.bars}>
                {day.map((h) => {
                  const at = Date.parse(h.time);
                  const lit = !!win && at >= win.start && at < win.end;
                  return (
                    <View
                      key={h.time}
                      style={[
                        styles.bar,
                        { height: `${25 + (75 * ((h.temp_f ?? lo) - lo)) / span}%` },
                        lit ? styles.barLit : styles.barDim,
                      ]}
                    />
                  );
                })}
              </View>
              <View style={styles.axis}>
                {[5, 9, 13, 17, 21].map((hr) => (
                  <Text key={hr} style={styles.axisText}>
                    {hourLabel(hr)}
                  </Text>
                ))}
              </View>
            </>
          ) : null}
        </View>
      </Pressable>

      <View style={styles.body}>
        {spots.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.spots}>
            {spots.map((sp) => (
              <SpotTile
                key={sp.id}
                spot={sp}
                width={tileW}
                tags={[
                  t(STATUS[sp.status ?? '']?.key ?? 'status.notChecked'),
                  sp === primary && rec.window ? `${rec.window.start}–${rec.window.end}` : t(`wx.waterKind.${sp.water_type ?? 'unknown'}`, { defaultValue: '' }),
                ].filter(Boolean)}
                onPress={onOpen}
              />
            ))}
          </ScrollView>
        ) : null}

        {warnings.length ? (
          <View style={[styles.alert, styles.warning]}>
            <View style={[styles.alertIcon, styles.onBlockIcon]}>
              <TriangleAlert size={17} color={Block.ink} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.alertTitle, styles.ink]}>
                {t('planCard.heads')}
                {warnings.length > 1 ? ` · ${warnings.length}` : ''}
              </Text>
              <Text style={[styles.alertText, styles.ink]} numberOfLines={3}>
                {warnings[0]}
              </Text>
            </View>
          </View>
        ) : null}
        {rule ? (
          <View style={[styles.alert, { backgroundColor: colors.surfaceRaised }]}>
            <View style={[styles.alertIcon, { backgroundColor: colors.surface }]}>
              <Scale size={17} color={colors.text} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.alertTitle, { color: colors.text }]}>
                {t('planCard.rules')}
                {lead?.status ? ` · ${t(STATUS[lead.status]?.key ?? 'status.notChecked')}` : ''}
              </Text>
              <Text style={[styles.alertText, { color: colors.textSecondary }]} numberOfLines={3}>
                {rule}
              </Text>
            </View>
          </View>
        ) : null}

        {rig.length ? (
          <View style={styles.rig}>
            <View style={styles.rigHead}>
              <Text style={[styles.rigTitle, styles.ink]} numberOfLines={1}>
                {[t('planCard.rig'), s.setup?.rig_name].filter(Boolean).join(' · ')}
              </Text>
              <View style={styles.rigCount}>
                <Text style={styles.rigCountText}>{t('planCard.items', { count: rig.length })}</Text>
              </View>
            </View>
            {rig.slice(0, 4).map((r, i) => (
              <View key={`${r.name}${i}`} style={styles.rigRow}>
                <View style={[styles.rigIcon, styles.onBlockIcon]}>
                  <Text style={styles.rigEmoji}>{gearEmoji(`${r.placement ?? ''} ${r.name}`)}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.rigName, styles.ink]} numberOfLines={1}>
                    {r.name}
                  </Text>
                  {r.spec ? (
                    <Text style={[styles.rigSpec, styles.ink]} numberOfLines={1}>
                      {r.spec}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <OpenButton label={t('planCard.open')} onPress={onOpen} />
    </View>
  );
}

function OpenButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.open, { backgroundColor: colors.primary }, pressed && styles.pressed]}
    >
      <Text style={[styles.openText, { color: colors.onPrimary }]}>{label}</Text>
      <ChevronRight size={17} color={colors.onPrimary} strokeWidth={3} />
    </Pressable>
  );
}

/** A spot as an illustrated card: a lake, river or shore drawn flat in the look's blues, the name and two tags. */
function SpotTile({ spot, width, tags, onPress }: { spot: Candidate; width: number; tags: string[]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.tile, { width }]}>
      <SpotArt kind={spot.water_type ?? 'lake'} />
      <View style={styles.tileText}>
        <Text style={styles.tileName} numberOfLines={2}>
          {spot.name}
        </Text>
      </View>
      <View style={styles.tags}>
        {tags.map((x) => (
          <Text key={x} style={styles.tag} numberOfLines={1}>
            {x}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

/** Hills, water and reeds as flat shapes: periwinkle sky, lime sun, cobalt water; rivers bend through, the coast is open sea. */
function SpotArt({ kind }: { kind: string }) {
  const river = kind === 'river' || kind === 'tidal_river';
  const coast = kind === 'coast';
  const reeds = Array.from({ length: 12 }, (_, i) => {
    const x = 6 + i * 16 + (i % 3) * 3;
    const h = 22 + ((i * 13) % 20);
    return `M${x} 160 Q${x - 4} ${160 - h / 2} ${x + 3} ${160 - h}`;
  });
  return (
    <Svg width="100%" height="100%" viewBox="0 0 190 160" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Rect width="190" height="160" fill={Block.peri} />
      <Circle cx="148" cy="62" r="17" fill={Block.lime} />
      <Ellipse cx="44" cy="46" rx="24" ry="6" fill="#FFFFFF" opacity={0.55} />
      {coast ? (
        <Path d="M0 98 L40 90 L70 96 V100 H0Z" fill={FAR_HILL} />
      ) : (
        <>
          <Path d="M0 88 L30 68 L58 80 L92 58 L128 80 L160 66 L190 76 V100 H0Z" fill={FAR_HILL} />
          <Path d="M0 96 L40 84 L86 94 L132 82 L190 90 V104 H0Z" fill={NEAR_HILL} />
        </>
      )}
      {river ? (
        <>
          <Rect y="100" width="190" height="60" fill={NEAR_HILL} />
          <Path d="M70 100 C90 112 40 128 70 160 H140 C110 130 160 114 120 100Z" fill={Block.cobalt} />
        </>
      ) : (
        <Rect y="100" width="190" height="60" fill={Block.cobalt} />
      )}
      <Path d="M118 114h28M126 121h16M110 129h36" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
      {coast ? null : reeds.map((d, i) => <Path key={i} d={d} stroke={Block.ink} strokeWidth={2.4} fill="none" strokeLinecap="round" />)}
    </Svg>
  );
}

/** Water temperature at the spot in °F: the river gauge, a water-quality sensor, or the sea surface. */
function waterTempF(spot: Candidate, near: HourlyWeather | null): number | null {
  const c = spot.conditions ?? {};
  const toF = (v: number, u?: string) => (/F/.test(u ?? '') ? v : (v * 9) / 5 + 32);
  const gauge = c.river?.series?.water_temp;
  const last = gauge?.points.at(-1)?.value;
  if (num(last)) return toF(last, gauge?.unit);
  const sensor = c.water_quality?.readings?.water_temp;
  if (sensor && num(sensor.latest)) return sensor.latest;
  const sea = c.waves?.hours ?? [];
  const sst = sea.find((h) => h.time === near?.time)?.sst_f ?? sea.find((h) => num(h.sst_f))?.sst_f;
  return num(sst) ? sst : null;
}

/** 5a / 9a / 1p, or 5时 / 9时 / 13时. */
function hourLabel(hr: number) {
  return currentLanguage() === 'zh' ? `${hr}时` : `${hr % 12 || 12}${hr < 12 ? 'a' : 'p'}`;
}

function gearEmoji(text: string) {
  const s = text.toLowerCase();
  if (/rod|竿/.test(s)) return '🎣';
  if (/reel|轮/.test(s)) return '🌀';
  if (/line|leader|线/.test(s)) return '🧵';
  if (/hook|钩/.test(s)) return '🪝';
  if (/float|bobber|漂/.test(s)) return '🎈';
  if (/weight|sinker|split shot|坠|铅/.test(s)) return '⚫';
  if (/bait|worm|powerbait|饵|虫/.test(s)) return '🪱';
  if (/lure|jig|spinner|spoon|crank|拟饵|亮片/.test(s)) return '✨';
  return '🎣';
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ink: { color: Block.ink },
  card: { borderRadius: Radius.xl, padding: INSET, gap: INSET, marginTop: Spacing.xs },
  loading: { height: 120, alignItems: 'center', justifyContent: 'center' },
  simple: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 13 },
  simpleText: { fontFamily: Fonts.bold, fontSize: 14 },
  hero: { borderRadius: Radius.xl - INSET, padding: 14, paddingBottom: 12, gap: 2 },
  // A plan still being made waits on a cobalt block; the type on it is white.
  making: { backgroundColor: Block.cobalt },
  onCobalt: { color: '#FFFFFF' },
  onCobaltDim: { color: 'rgba(255, 255, 255, 0.82)' },
  kicker: { fontFamily: Fonts.bold, fontSize: 12, color: Block.ink },
  big: { fontFamily: Fonts.black, fontSize: 34, lineHeight: 39, letterSpacing: -1, color: Block.ink },
  line: { fontFamily: Fonts.bold, fontSize: 13, color: Block.ink },
  // The four numbers sit on an ink bar across the verdict block.
  stats: { flexDirection: 'row', marginTop: 12, backgroundColor: Block.ink, borderRadius: Radius.lg - 2, paddingVertical: 9 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  statRule: { borderLeftWidth: 1, borderLeftColor: 'rgba(255, 255, 255, 0.14)' },
  statValue: { fontFamily: Fonts.black, fontSize: 15, color: '#FFFFFF' },
  statLabel: { marginTop: 1, fontFamily: Fonts.bold, fontSize: 10.5, color: '#A9AAB6' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 30, marginTop: 12 },
  bar: { flex: 1, borderRadius: 4 },
  barLit: { backgroundColor: Block.ink },
  barDim: { backgroundColor: 'rgba(20, 20, 24, 0.16)' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { fontFamily: Fonts.bold, fontSize: 10, color: 'rgba(20, 20, 24, 0.62)' },
  steps: { flexDirection: 'row', gap: 4, marginTop: 12, marginBottom: 8 },
  stepBar: { flex: 1, height: 6, borderRadius: 3 },

  body: { gap: INSET },
  spots: { gap: INSET },
  tile: { height: 150, borderRadius: Radius.lg, overflow: 'hidden' },
  tileText: { position: 'absolute', left: 12, right: 12, top: 11 },
  tileName: { fontFamily: Fonts.black, fontSize: 16, lineHeight: 20, letterSpacing: -0.2, color: Block.ink },
  tags: { position: 'absolute', left: 8, right: 8, bottom: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  tag: { overflow: 'hidden', borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 4, fontFamily: Fonts.bold, fontSize: 11, color: '#FFFFFF', backgroundColor: Block.ink },
  alert: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderRadius: Radius.lg, paddingHorizontal: 12, paddingVertical: 12 },
  warning: { backgroundColor: Block.coral },
  alertIcon: { width: 34, height: 34, borderRadius: Radius.md - 3, alignItems: 'center', justifyContent: 'center' },
  // An icon square on a colour block: a wash of white.
  onBlockIcon: { backgroundColor: 'rgba(255, 255, 255, 0.5)' },
  alertTitle: { fontFamily: Fonts.black, fontSize: 14 },
  alertText: { marginTop: 2, fontFamily: Fonts.medium, fontSize: 12.5, lineHeight: 18 },
  rig: { borderRadius: Radius.lg, paddingHorizontal: 12, paddingBottom: 4, backgroundColor: Block.pink },
  rigHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  rigTitle: { flex: 1, fontFamily: Fonts.black, fontSize: 14 },
  rigCount: { backgroundColor: Block.ink, borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 3 },
  rigCountText: { fontFamily: Fonts.bold, fontSize: 11.5, color: '#FFFFFF' },
  rigRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: 'rgba(20, 20, 24, 0.1)' },
  rigIcon: { width: 34, height: 34, borderRadius: Radius.md - 3, alignItems: 'center', justifyContent: 'center' },
  rigEmoji: { fontSize: 17 },
  rigName: { fontFamily: Fonts.bold, fontSize: 13.5 },
  rigSpec: { marginTop: 1, fontFamily: Fonts.medium, fontSize: 12, opacity: 0.75 },
  open: { minHeight: 46, borderRadius: Radius.lg - 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  openText: { fontFamily: Fonts.black, fontSize: 15 },
});
