import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { QuotaEstimate } from '@/components/app/quota-estimate';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { currentLocale } from '@/i18n';
import type { Job, PlanTab } from '@/services/api/plan-types';
import { addDays, dayLabel, isoDate } from '@/utils/dates';
import { openLink } from '../Markdown';
import { ANSWER_LOOK, answerOf } from '../labels';
import { Bullets } from './bits';
import { Contours, Skin, round } from '@/theme';

type Props = {
  job: Job;
  /** "Get the latest intel" for a date; omitted when it cannot update. */
  onUpdate?: (date: string, tabs: PlanTab[]) => Promise<void>;
  /** A job of this conversation is running: no update can start. */
  running?: boolean;
  /** That job is an update: the button says so until it ends. */
  updating?: boolean;
  /** Parts picked from the start, from the briefing that led here. */
  suggested?: string;
};

const PARTS: PlanTab[] = ['conditions', 'reports', 'regulations', 'setup'];

const STAGE: Record<string, string> = { early: 'verdict.stage.early', peak: 'verdict.stage.peak', late: 'verdict.stage.late', over: 'verdict.stage.over' };

/**
 * The verdict at the top of a spot page (the web app's pages.js verdictCard): the day, the verdict, the summary, the
 * season stage, the best time, what changed since the last plan, then "Get the latest intel" / "Pick another day".
 */
export function VerdictCard({ job, onUpdate, running = false, updating = false, suggested = '' }: Props) {
  const { t } = useTranslation();
  const s = job.state;
  const rec = s.recommendation ?? {};
  const trip = s.trip ?? {};
  const v = answerOf(s);
  const look = ANSWER_LOOK[v.answer];
  // Owner 12/10: a day that is unsafe or closed can be checked again or for another day too, when the plan found spots.
  const updatable = rec.kind === 'fishing' || rec.kind === 'scouting' || (rec.kind === 'none' && (s.candidates ?? []).length > 0);
  const phase = s.run_phase;
  return (
    <View style={styles.wrap}>
      <View style={[styles.hero, { backgroundColor: look.bg }]}>
        <Contours />
        <View style={styles.top}>
          <AppText style={[styles.date, { color: look.ink }]}>
            {trip.date ? dayLabel(trip.date, { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
          </AppText>
          {s.refresh ? <AppText style={[styles.date, { color: look.ink }]}>{t('verdict.quickUpdate')}</AppText> : null}
        </View>
        <View style={styles.big}>
          <AppText style={[styles.bigText, v.answer !== 'go' && styles.bigLong, { color: look.ink }]}>{t(v.key)}</AppText>
          <View style={[styles.mark, { borderColor: look.ink }]}>
            <AppText style={[styles.markText, { color: look.ink }]}>{look.mark}</AppText>
          </View>
        </View>
        {rec.summary ? <AppText style={[styles.summary, { color: look.ink }]}>{rec.summary}</AppText> : null}
      </View>
      <View style={styles.card}>
        {phase?.phase && STAGE[phase.phase] ? <SeasonStage phase={phase} /> : null}
        {rec.window ? (
          <View style={styles.window}>
            <AppText tone="secondary" style={styles.k}>
              {t('verdict.bestTime')}
            </AppText>
            <AppText style={styles.v}>{`${rec.window.start}–${rec.window.end}`}</AppText>
          </View>
        ) : null}
        <Changes state={s} />
        {updatable && onUpdate ? (
          <UpdateRow planDate={trip.date} onUpdate={onUpdate} running={running} updating={updating} status={s.tab_status} suggested={suggested.split(',')} />
        ) : null}
      </View>
    </View>
  );
}

/** What changed since the plan this one updates (.fc-changes). */
export function Changes({ state }: { state: Job['state'] }) {
  const { t } = useTranslation();
  if (!state.changes?.length) return null;
  return (
    <View style={styles.changes}>
      <AppText style={styles.changesTitle}>{t('verdict.since', { date: state.refresh?.from_date ?? '' })}</AppText>
      <Bullets items={state.changes} />
    </View>
  );
}

/** Where the run stands on the trip date, with the posts that show it (run_phase.py); tap for why. */
function SeasonStage({ phase }: { phase: NonNullable<Job['state']['run_phase']> }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.season}>
      <Pressable onPress={() => setOpen(!open)} style={styles.seasonHead} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <AppText tone="secondary" style={styles.k}>
          {t('verdict.season')}
        </AppText>
        <AppText style={styles.seasonName}>{t(STAGE[phase.phase ?? ''])}</AppText>
        {phase.fish_now_at?.length ? <AppText style={styles.where}>{t('verdict.fishNow', { where: phase.fish_now_at.join(', ') })}</AppText> : null}
      </Pressable>
      {open ? (
        <>
          {phase.reasoning ? <AppText style={styles.why}>{phase.reasoning}</AppText> : null}
          {(phase.evidence ?? []).map((e, i) => (
            <AppText key={i} tone="secondary" style={styles.quote}>
              {`${[e.date, e.location].filter(Boolean).join(' · ')} — `}
              <AppText style={styles.link} onPress={() => e.url && openLink(e.url)}>{`“${e.quote ?? ''}”`}</AppText>
            </AppText>
          ))}
        </>
      ) : null}
    </View>
  );
}

type UpdateProps = { planDate?: string; onUpdate: NonNullable<Props['onUpdate']>; running: boolean; updating: boolean; status: Job['state']['tab_status']; suggested: string[] };

/** What to update (everything, or some of the tabs) and for which day. "Get the latest intel" re-checks the plan's own day; "Pick another day" the same spot for a new day (pages.js updateRow). */
function UpdateRow({ planDate, onUpdate, running, updating, status, suggested }: UpdateProps) {
  const { t } = useTranslation();
  const past = !planDate || planDate < isoDate(new Date());
  const [days, setDays] = useState(past);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [parts, setParts] = useState<PlanTab[]>(() => PARTS.filter((p) => suggested.includes(p))); // none picked: everything
  const chosen = parts.length ? parts : PARTS; // named one by one: without names the server leaves the rig out (owner 12/25)
  const toggle = (part: PlanTab) => setParts((old) => PARTS.filter((p) => (p === part) !== old.includes(p)));
  const off = running || !!busy;
  const run = async (which: string, date: string) => {
    if (off) return;
    setBusy(which);
    try {
      await onUpdate(date, chosen);
    } finally {
      setBusy(null);
    }
  };
  // A new day checks the conditions and the rules again whatever was picked (server plan_tabs.expand).
  const estimated = past || (days && picked) ? PARTS.filter((p) => chosen.includes(p) || p === 'conditions' || p === 'regulations') : chosen;
  const choices = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i)).filter((d) => isoDate(d) !== planDate);
  return (
    <View style={styles.update}>
      <AppText style={styles.title}>{t('verdict.what')}</AppText>
      {PARTS.filter((p) => status?.[p]?.status === 'maybe_outdated').map((p) => (
        <AppText key={p} style={styles.outdated}>
          {t('verdict.outdated', { part: t(`plan.tab.${p}`), reason: status?.[p]?.reason })}
        </AppText>
      ))}
      <View style={styles.parts}>
        <Chip label={t('verdict.all')} selected={!parts.length} onPress={() => setParts([])} />
        {PARTS.map((p) => (
          <Chip key={p} label={t(`plan.tab.${p}`)} selected={parts.includes(p)} onPress={() => toggle(p)} />
        ))}
      </View>
      {!past ? (
        <View style={styles.actions}>
          <Pressable onPress={() => planDate && void run('latest', planDate)} disabled={off} style={[styles.go, off && styles.off]}>
            <AppText style={styles.goText}>{t(updating || busy ? 'verdict.updating' : parts.length ? 'verdict.updateParts' : 'verdict.latest')}</AppText>
          </Pressable>
          <Pressable onPress={() => setDays(!days)} accessibilityState={{ expanded: days }} style={[styles.other, days && styles.otherOn]}>
            <AppText style={[styles.otherText, days && { color: Skin.ink }]}>{t('verdict.otherDay')}</AppText>
          </Pressable>
        </View>
      ) : (
        <AppText style={styles.title}>{t('verdict.dayPassed')}</AppText>
      )}
      {days ? (
        <View style={styles.days}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayChips}>
            {choices.map((d, i) => {
              const iso = isoDate(d);
              const on = picked === iso;
              return (
                <Pressable key={iso} onPress={() => setPicked(iso)} style={[styles.day, on && styles.dayOn]}>
                  <AppText style={[styles.dayName, on && { color: Skin.ink }]}>
                    {i === 0 && iso === isoDate(new Date()) ? t('common.today') : d.toLocaleDateString(currentLocale(), { weekday: 'short' })}
                  </AppText>
                  <AppText tone="secondary" style={styles.dayDate}>
                    {d.toLocaleDateString(currentLocale(), { month: 'numeric', day: 'numeric' })}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            onPress={() => picked && void run('day', picked)}
            disabled={!picked || off}
            style={[styles.go, styles.goDay, (!picked || off) && styles.off]}
          >
            <AppText style={styles.goText}>{t(updating || busy ? 'verdict.updating' : 'verdict.updateDay')}</AppText>
          </Pressable>
        </View>
      ) : null}
      <AppText tone="secondary" style={styles.note}>
        {t(parts.length ? 'verdict.partsNote' : 'verdict.updateNote')}
      </AppText>
      <QuotaEstimate left activity="tab_update" tabs={estimated} />
    </View>
  );
}

const styles = StyleSheet.create({
  outdated: { fontSize: 13, lineHeight: 19, color: Skin.unsureText, marginTop: 4 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 14 },
  wrap: { gap: 8 },
  hero: { overflow: 'hidden', borderRadius: round(28), paddingVertical: 18, paddingHorizontal: 18 },
  card: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: round(24), backgroundColor: Skin.card },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  date: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  big: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  bigText: { flex: 1, fontSize: 56, lineHeight: 66, fontWeight: Skin.heavy, letterSpacing: -2 },
  bigLong: { fontSize: 36, lineHeight: 44, letterSpacing: -1 },
  mark: { width: 54, height: 54, borderRadius: round(27), borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 26, lineHeight: 32, fontWeight: Skin.heavy },
  summary: { marginTop: 6, lineHeight: 23, fontSize: 15.5, fontWeight: '600' },
  window: { flexDirection: 'row', gap: 10, alignItems: 'baseline' },
  k: { fontSize: 14 },
  v: { fontSize: 17, fontWeight: Skin.heavy, color: Skin.ink },
  changes: {
    marginTop: 14,
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Skin.ink,
    borderRadius: round(10),
    backgroundColor: Skin.soft,
  },
  changesTitle: { fontSize: 11, lineHeight: 17, letterSpacing: 1, fontWeight: '700', color: Skin.ink },
  season: { marginTop: 4, marginBottom: 10 },
  seasonHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 10 },
  seasonName: { fontWeight: '700', fontSize: 14 },
  where: { color: Skin.ink, fontSize: 13 },
  why: { marginTop: 8, marginBottom: 4, color: Skin.ink, lineHeight: 21 },
  quote: { fontSize: 13, marginTop: 4 },
  link: { color: Skin.ink, fontSize: 13 },
  update: { marginTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  go: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: round(14), backgroundColor: Skin.main, alignSelf: 'flex-start' },
  goDay: { marginTop: 10 },
  off: { opacity: 0.45 },
  goText: { color: Skin.onMain, fontWeight: '800', fontSize: 15 },
  other: { paddingVertical: 10, paddingHorizontal: 14, backgroundColor: Skin.soft, borderWidth: 1.5, borderColor: Skin.soft, borderRadius: round(14) },
  otherOn: { borderColor: Skin.ink },
  otherText: { fontSize: 14 },
  title: { fontSize: 15, fontWeight: '800' },
  days: { marginTop: 12 },
  dayChips: { gap: 6, paddingBottom: 4 },
  day: { alignItems: 'center', minWidth: 56, paddingVertical: 7, paddingHorizontal: 8, borderWidth: 1, borderColor: Skin.line, borderRadius: round(10) },
  dayOn: { borderColor: Skin.ink, backgroundColor: Skin.soft },
  dayName: { fontSize: 13 },
  dayDate: { fontSize: 11 },
  note: { marginTop: 6, fontSize: 12 },
});
