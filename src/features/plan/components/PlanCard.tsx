import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, Scale, TriangleAlert } from 'lucide-react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import type { Candidate, HourlyWeather, Job } from '@/services/api/plan-types';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { SkyIcon, skyOf } from '../conditions/wx';
import { nearHour } from '../conditions/WeatherCards';
import { bearing, fmt, num, windowMs, wxKit } from '../conditions/wx-logic';
import { STAGES, STATUS, verdictOf } from '../labels';
import { useJobPolling } from '../useJobPolling';
import { plainRule } from './OverviewTab';

const NOT_PLAN = new Set(['answered', 'clarify', 'digest']);
const ACTIVE = new Set(['queued', 'running']);
const HERO = ['#2c6a4c', '#0f2a24', '#07130f'] as const;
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
 * A plan Echo made or updated, as the prototype's trip answer: a forecast card (verdict, best window, air / wind /
 * water / sunrise, the day's hours with the window lit), the spots as illustrated cards, the first warning and the
 * rule, the rig, and a button to the full plan. While the plan is still being made it shows the steps.
 */
export function PlanCard({ id, fallback }: { id: string; fallback: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const plan = usePlan(id);
  const open = () => router.push({ pathname: '/spot/[id]', params: { id } });

  if (plan.state === 'loading')
    return (
      <LinearGradient colors={HERO} start={{ x: 1, y: 0 }} end={{ x: 0.1, y: 1 }} style={[styles.card, styles.loading]}>
        <ActivityIndicator color="#c8f59a" />
      </LinearGradient>
    );
  if (plan.state === 'none')
    return (
      <Pressable onPress={open} accessibilityRole="button" style={[styles.simple, { backgroundColor: colors.accentSoft, borderColor: colors.accent }]}>
        <Text style={[styles.flex, { color: colors.accentText, fontWeight: '700' }]}>{fallback}</Text>
        <Text style={{ color: colors.accentText, fontWeight: '700' }}>{t('planCard.open')} ›</Text>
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
      <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <LinearGradient colors={HERO} start={{ x: 1, y: 0 }} end={{ x: 0.1, y: 1 }} style={[styles.hero, styles.heroAlone]}>
          <Text style={styles.kicker}>{[making ? t('planCard.making') : t('planCard.unfinished'), date].filter(Boolean).join(' · ')}</Text>
          <Text style={styles.big} numberOfLines={2}>
            {where || t('planCard.newPlan')}
          </Text>
          {trip.species ? <Text style={styles.line}>{trip.species}</Text> : null}
          <View style={styles.steps}>
            {STAGES.map((k) => (
              <View
                key={k}
                style={[styles.stepBar, { backgroundColor: done.has(k) ? '#b5ea79' : k === current && making ? '#ffffff' : 'rgba(255,255,255,0.14)' }]}
              />
            ))}
          </View>
          {making ? (
            <View style={styles.row}>
              <ActivityIndicator color="#c8f59a" size="small" />
              <Text style={styles.line}>{t('planCard.step', { n: step, total: STAGES.length, stage: t(`stage.${current ?? 'intake'}`) })}</Text>
            </View>
          ) : null}
        </LinearGradient>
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
  const tone = { go: colors.go, ok: colors.ok, warn: colors.warn, bad: colors.bad, muted: colors.muted }[v.tone];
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
        num(water) ? { value: `${fmt(kit.tv(water))}°`, label: t('planCard.water') } : { value: `${fmt(near.rain_chance)}%`, label: t('planCard.rain') },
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
  const tileW = spots.length > 1 ? 190 : width - Spacing.md * 2 - 2 * Spacing.sm - 2;

  return (
    <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${t(v.key)} ${where}`}>
        <LinearGradient colors={HERO} locations={[0, 0.5, 1]} start={{ x: 1, y: 0 }} end={{ x: 0.1, y: 1 }} style={styles.hero}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.kicker} numberOfLines={1}>
                {[t('planCard.plan'), date, s.trip?.species].filter(Boolean).join(' · ')}
              </Text>
              <View style={[styles.row, { marginTop: 4 }]}>
                <View style={[styles.dot, { backgroundColor: tone }]} />
                <Text style={styles.big}>{t(v.key)}</Text>
              </View>
              <Text style={styles.line}>{rec.window ? t('planCard.window', { start: rec.window.start, end: rec.window.end }) : where}</Text>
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
                        lit ? styles.barLit : { backgroundColor: 'rgba(255,255,255,0.22)' },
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
        </LinearGradient>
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
                  sp === primary && rec.window
                    ? `${rec.window.start}–${rec.window.end}`
                    : t(`wx.waterKind.${sp.water_type ?? 'unknown'}`, { defaultValue: '' }),
                ].filter(Boolean)}
                onPress={onOpen}
              />
            ))}
          </ScrollView>
        ) : null}

        {warnings.length ? (
          <View style={[styles.alert, { backgroundColor: withAlpha(colors.warn, 0.12), borderColor: withAlpha(colors.warn, 0.3) }]}>
            <View style={[styles.alertIcon, { backgroundColor: withAlpha(colors.warn, 0.18) }]}>
              <TriangleAlert size={16} color={colors.warn} strokeWidth={2.4} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.alertTitle, { color: colors.text }]}>
                {t('planCard.heads')}
                {warnings.length > 1 ? ` · ${warnings.length}` : ''}
              </Text>
              <Text style={[styles.alertText, { color: colors.textSecondary }]} numberOfLines={3}>
                {warnings[0]}
              </Text>
            </View>
          </View>
        ) : null}
        {rule ? (
          <View style={[styles.alert, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            <View style={[styles.alertIcon, { backgroundColor: colors.accentSoft }]}>
              <Scale size={16} color={colors.accentText} strokeWidth={2.2} />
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
          <View style={[styles.rig, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            <View style={styles.rigHead}>
              <Text style={[styles.rigTitle, { color: colors.text }]} numberOfLines={1}>
                {[t('planCard.rig'), s.setup?.rig_name].filter(Boolean).join(' · ')}
              </Text>
              <Text style={[styles.rigCount, { color: colors.accentText }]}>{t('planCard.items', { count: rig.length })}</Text>
            </View>
            {rig.slice(0, 4).map((r, i) => (
              <View key={`${r.name}${i}`} style={[styles.rigRow, { borderTopColor: colors.divider }]}>
                <View style={[styles.rigIcon, { backgroundColor: withAlpha(colors.accent, 0.12) }]}>
                  <Text style={styles.rigEmoji}>{gearEmoji(`${r.placement ?? ''} ${r.name}`)}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.rigName, { color: colors.text }]} numberOfLines={1}>
                    {r.name}
                  </Text>
                  {r.spec ? (
                    <Text style={[styles.rigSpec, { color: colors.textSecondary }]} numberOfLines={1}>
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
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
      <LinearGradient colors={['#d9f7b4', colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.openFill}>
        <Text style={[styles.openText, { color: colors.onAccent }]}>{label}</Text>
        <ChevronRight size={17} color={colors.onAccent} strokeWidth={2.6} />
      </LinearGradient>
    </Pressable>
  );
}

/** A spot as the prototype's illustrated card: a drawn lake, river or shore at dawn, the name and two tags. */
function SpotTile({ spot, width, tags, onPress }: { spot: Candidate; width: number; tags: string[]; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.tile, { width }]}>
      <SpotArt kind={spot.water_type ?? 'lake'} />
      <LinearGradient colors={['rgba(4,14,12,0.75)', 'rgba(4,14,12,0)']} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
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

/** Hills, water and reeds in the app's night greens; rivers bend through, the coast is open sea. */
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
      <Defs>
        <SvgGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1b3d36" />
          <Stop offset="1" stopColor="#4a6b4f" />
        </SvgGradient>
        <SvgGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={coast ? '#2b6a74' : '#2f6e66'} />
          <Stop offset="1" stopColor="#0d2f30" />
        </SvgGradient>
      </Defs>
      <Rect width="190" height="160" fill="url(#sky)" />
      <Circle cx="148" cy="62" r="17" fill="#fff3cf" opacity={0.85} />
      <Ellipse cx="44" cy="40" rx="24" ry="6" fill="#ffffff" opacity={0.18} />
      {coast ? (
        <Path d="M0 98 L40 90 L70 96 V100 H0Z" fill="#183a33" />
      ) : (
        <>
          <Path d="M0 88 L30 68 L58 80 L92 58 L128 80 L160 66 L190 76 V100 H0Z" fill="#1f4a3e" />
          <Path d="M0 96 L40 84 L86 94 L132 82 L190 90 V104 H0Z" fill="#163b32" />
        </>
      )}
      {river ? (
        <>
          <Rect y="100" width="190" height="60" fill="#163b32" />
          <Path d="M70 100 C90 112 40 128 70 160 H140 C110 130 160 114 120 100Z" fill="url(#water)" />
        </>
      ) : (
        <Rect y="100" width="190" height="60" fill="url(#water)" />
      )}
      <Path d="M118 114h28M126 121h16M110 129h36" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" opacity={0.35} />
      {coast ? null : reeds.map((d, i) => <Path key={i} d={d} stroke="#3f7a52" strokeWidth={2.2} fill="none" strokeLinecap="round" />)}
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
  card: { borderRadius: 22, borderWidth: 1, overflow: 'hidden', marginTop: Spacing.xs },
  loading: { height: 120, alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  simple: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 1, borderRadius: Radius.md, padding: Spacing.sm + 4 },
  hero: { padding: 14, paddingBottom: 12, gap: 2 },
  heroAlone: { marginBottom: Spacing.sm },
  kicker: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.2, color: '#a9d79a' },
  big: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: '#ffffff' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  line: { fontSize: 12.5, fontWeight: '600', color: '#d3e6d8' },
  stats: {
    flexDirection: 'row',
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 2 },
  statRule: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.08)' },
  statValue: { fontSize: 14, fontWeight: '800', color: '#ffffff' },
  statLabel: { marginTop: 1, fontSize: 10.5, fontWeight: '600', color: '#a9c2b3' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 28, marginTop: 10 },
  bar: { flex: 1, borderRadius: 3 },
  barLit: { backgroundColor: '#e9ffd0', shadowColor: '#c8f59a', shadowOpacity: 0.9, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { fontSize: 10, fontWeight: '600', color: '#a9c2b3' },
  steps: { flexDirection: 'row', gap: 4, marginTop: 12, marginBottom: 8 },
  stepBar: { flex: 1, height: 5, borderRadius: 3, transform: [{ skewX: '-20deg' }] },

  body: { padding: Spacing.sm, gap: Spacing.sm },
  spots: { gap: 10 },
  tile: { height: 150, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(200,245,154,0.16)' },
  tileText: { position: 'absolute', left: 12, right: 12, top: 12 },
  tileName: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2, color: '#ffffff' },
  tags: { position: 'absolute', left: 8, right: 8, bottom: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  tag: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: '700',
    color: '#eaf6ee',
    backgroundColor: 'rgba(6,22,18,0.6)',
  },
  alert: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  alertIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  alertTitle: { fontSize: 13.5, fontWeight: '800' },
  alertText: { marginTop: 2, fontSize: 12.5, lineHeight: 18 },
  rig: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 12, paddingBottom: 4 },
  rigHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  rigTitle: { flex: 1, fontSize: 13, fontWeight: '800' },
  rigCount: { fontSize: 12, fontWeight: '700' },
  rigRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  rigIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rigEmoji: { fontSize: 17 },
  rigName: { fontSize: 13.5, fontWeight: '700' },
  rigSpec: { marginTop: 1, fontSize: 12 },
  open: { paddingHorizontal: Spacing.sm, paddingBottom: Spacing.sm },
  openFill: { borderRadius: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  openText: { fontSize: 14.5, fontWeight: '800' },
});
