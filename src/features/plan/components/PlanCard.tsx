import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Backpack, ChevronRight, MapPin, Scale, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import type { Candidate, HourlyWeather, Job } from '@/services/api/plan-types';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { darkColors, Radius, Spacing, useTheme } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { SkyIcon, skyOf } from '../conditions/wx';
import { nearHour } from '../conditions/WeatherCards';
import { bearing, fmt, num, windowMs, wxKit } from '../conditions/wx-logic';
import { STAGES, STATUS, verdictOf } from '../labels';
import { useJobPolling } from '../useJobPolling';
import { plainRule } from './OverviewTab';

const NOT_PLAN = new Set(['answered', 'clarify', 'digest']);
const ACTIVE = new Set(['queued', 'running']);
const HERO = ['#3a3d40', '#1d1f21', '#0f1011'] as const;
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
 * A plan Echo made or updated, short enough to read without leaving the chat: where, when and whether to go over a
 * drawing of the water, the best window on the day, the numbers of that hour, then one line each for the first
 * warning, the rule, the rig and the backup spots. The rest is on the plan's page. While the plan is still being made
 * it shows the steps.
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
  const unit = useResearchPrefs((p) => p.tempUnit);
  const s = job.state;
  const rec = s.recommendation ?? {};
  const v = verdictOf(rec.kind);
  const tone = { go: darkColors.go, ok: darkColors.ok, warn: darkColors.warn, bad: darkColors.bad, muted: darkColors.muted }[v.tone];
  const cands = [...(s.candidates ?? [])].sort(byRank);
  const primary = cands.find((c) => c.id === rec.primary_id);
  const lead = primary ?? cands[0];
  const backups = primary ? cands.filter((c) => c !== primary && c.status !== 'closed') : [];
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
    return hr >= 5 && hr <= 21;
  });
  const warnings = [...(c.hazards ?? []), ...(c.cautions ?? [])].map(kit.degText);
  const rule = lead?.regulation ? plainRule(lead.regulation, 'species_rule_summary') : '';
  const unsure = lead?.status === 'closed' || lead?.status === 'unresolved' ? t(STATUS[lead.status].key) : '';
  const rig = s.setup?.components ?? [];
  const title = primary?.name || where || t(v.key);
  const listSep = currentLanguage() === 'zh' ? '、' : ', ';

  return (
    <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${t(v.key)} ${title}`}>
        <View style={styles.hero}>
          <SpotArt kind={lead?.water_type ?? 'lake'} />
          <LinearGradient
            colors={['rgba(12,13,14,0.55)', 'rgba(12,13,14,0.45)', 'rgba(12,13,14,0.94)']}
            locations={[0, 0.35, 0.8]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.row}>
            <Text style={[styles.kicker, styles.flex]} numberOfLines={1}>
              {[date, s.trip?.species].filter(Boolean).join(' · ')}
            </Text>
            <View style={styles.verdict}>
              <View style={[styles.dot, { backgroundColor: tone }]} />
              <Text style={styles.verdictText}>{t(v.key)}</Text>
            </View>
          </View>
          <Text style={styles.big} numberOfLines={2}>
            {title}
          </Text>
          {primary && where && !title.includes(where) ? (
            <Text style={styles.line} numberOfLines={1}>
              {where}
            </Text>
          ) : null}
          {rec.window ? (
            <View style={[styles.row, styles.window]}>
              <View style={styles.flex}>
                <Text style={styles.statLabel}>{t('planCard.best')}</Text>
                <Text style={styles.windowText}>
                  {rec.window.start}–{rec.window.end}
                </Text>
              </View>
              {near ? <SkyIcon kind={skyOf(near, c.weather?.sun).kind} size={38} /> : null}
            </View>
          ) : null}
          {win && day.length > 3 ? (
            <>
              <View style={styles.hours}>
                {day.map((h) => {
                  const at = Date.parse(h.time);
                  return <View key={h.time} style={[styles.hour, at >= win.start && at < win.end ? styles.hourLit : null]} />;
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
          {stats.length ? (
            <View style={styles.stats}>
              {stats.map((x) => (
                <View key={x.label} style={styles.flex}>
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
        </View>
        <View style={styles.facts}>
          {warnings.length ? (
            <Fact
              icon={TriangleAlert}
              color={colors.warn}
              label={[t('planCard.heads'), warnings.length > 1 ? warnings.length : ''].filter(Boolean).join(' · ')}
              text={warnings[0]}
            />
          ) : null}
          {rule || unsure ? (
            <Fact
              icon={Scale}
              color={unsure ? colors.warn : colors.textSecondary}
              label={[t('planCard.rules'), unsure].filter(Boolean).join(' · ')}
              text={rule ?? ''}
            />
          ) : null}
          {rig.length ? (
            <Fact
              icon={Backpack}
              color={colors.textSecondary}
              label={[t('planCard.rig'), s.setup?.rig_name].filter(Boolean).join(' · ')}
              text={rig.map((r) => r.name).join(listSep)}
              lines={2}
            />
          ) : null}
          {backups.length ? (
            <Fact icon={MapPin} color={colors.textSecondary} label={t('planCard.backup')} text={backups.map((b) => b.name).join(listSep)} lines={2} />
          ) : null}
        </View>
      </Pressable>
      <OpenButton label={t('planCard.open')} onPress={onOpen} />
    </View>
  );
}

/** One thing to know before going, in short; the plan's page has the rest. */
function Fact({ icon: Icon, color, label, text, lines = 3 }: { icon: LucideIcon; color: string; label: string; text: string; lines?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      <Icon size={17} color={color} strokeWidth={2.2} style={styles.factIcon} />
      <View style={styles.flex}>
        <Text style={[styles.factLabel, { color: colors.text }]}>{label}</Text>
        {text ? (
          <Text style={[styles.factText, { color: colors.textSecondary }]} numberOfLines={lines}>
            {text}
          </Text>
        ) : null}
      </View>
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

/** Hills, water and reeds in greys, so the only green on the card is the best window and the button; rivers bend through, the coast is open sea. */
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
          <Stop offset="0" stopColor="#2a2d30" />
          <Stop offset="1" stopColor="#6a6f74" />
        </SvgGradient>
        <SvgGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={coast ? '#5a6066' : '#565c61'} />
          <Stop offset="1" stopColor="#1c1f22" />
        </SvgGradient>
      </Defs>
      <Rect width="190" height="160" fill="url(#sky)" />
      <Circle cx="148" cy="62" r="17" fill="#ffffff" opacity={0.85} />
      <Ellipse cx="44" cy="40" rx="24" ry="6" fill="#ffffff" opacity={0.18} />
      {coast ? (
        <Path d="M0 98 L40 90 L70 96 V100 H0Z" fill="#2c3033" />
      ) : (
        <>
          <Path d="M0 88 L30 68 L58 80 L92 58 L128 80 L160 66 L190 76 V100 H0Z" fill="#3c4145" />
          <Path d="M0 96 L40 84 L86 94 L132 82 L190 90 V104 H0Z" fill="#2c3033" />
        </>
      )}
      {river ? (
        <>
          <Rect y="100" width="190" height="60" fill="#2c3033" />
          <Path d="M70 100 C90 112 40 128 70 160 H140 C110 130 160 114 120 100Z" fill="url(#water)" />
        </>
      ) : (
        <Rect y="100" width="190" height="60" fill="url(#water)" />
      )}
      <Path d="M118 114h28M126 121h16M110 129h36" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" opacity={0.35} />
      {coast ? null : reeds.map((d, i) => <Path key={i} d={d} stroke="#4c5257" strokeWidth={2.2} fill="none" strokeLinecap="round" />)}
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

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { borderRadius: 22, borderWidth: 1, overflow: 'hidden', marginTop: Spacing.xs },
  loading: { height: 120, alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  simple: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 1, borderRadius: Radius.md, padding: Spacing.sm + 4 },
  hero: { padding: 14, gap: 2, overflow: 'hidden' },
  heroAlone: { marginBottom: Spacing.sm },
  kicker: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.2, color: '#c9cdd0' },
  big: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: '#ffffff' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  line: { fontSize: 12.5, fontWeight: '600', color: '#d9dcde' },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  verdictText: { fontSize: 12, fontWeight: '800', color: '#ffffff' },
  window: { marginTop: 14 },
  windowText: { fontSize: 21, fontWeight: '800', letterSpacing: -0.3, color: '#ffffff' },
  hours: { flexDirection: 'row', gap: 2, marginTop: 8 },
  hour: { flex: 1, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  hourLit: { backgroundColor: '#b5ea79' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { fontSize: 10, fontWeight: '600', color: '#b4b9bd' },
  stats: { flexDirection: 'row', marginTop: 12 },
  statValue: { fontSize: 15, fontWeight: '800', color: '#ffffff' },
  statLabel: { marginTop: 1, fontSize: 11, fontWeight: '600', color: '#b4b9bd' },
  steps: { flexDirection: 'row', gap: 4, marginTop: 12, marginBottom: 8 },
  stepBar: { flex: 1, height: 5, borderRadius: 3, transform: [{ skewX: '-20deg' }] },
  facts: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: Spacing.md, gap: 12 },
  fact: { flexDirection: 'row', gap: 10 },
  factIcon: { marginTop: 1, flexShrink: 0 },
  factLabel: { fontSize: 13.5, fontWeight: '700' },
  factText: { marginTop: 2, fontSize: 13, lineHeight: 18 },
  open: { paddingHorizontal: Spacing.sm, paddingBottom: Spacing.sm },
  openFill: { borderRadius: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  openText: { fontSize: 14.5, fontWeight: '800' },
});
