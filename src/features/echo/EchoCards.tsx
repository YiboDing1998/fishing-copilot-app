import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { logFromPlan, lookBackOn } from '../log/from-plan';
import type { Outing } from '../log/outing';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage, currentLocale } from '@/i18n';
import type { PendingAction, Reminder } from '@/services/api/echo';
import type { DigestSpot, Job, SeasonPhase, TripChoice } from '@/services/api/plan-types';
import type { Watch } from '@/services/api/watches';
import { Skin, useTheme, round } from '@/theme';
import { EchoAvatar } from './EchoAvatar';

export const PHASE_COLOR: Record<SeasonPhase, string> = {
  early: Skin.blue,
  peak: Skin.main,
  late: Skin.unsure,
  closed: Skin.no,
  off_season: '#A3A6B2',
  unknown: '#A3A6B2',
};

/** "12:54", or "12/13 12:54" on another day (echo.js when()). */
export function echoTime(at: number): string {
  const d = new Date(at * 1000);
  const time = d.toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === new Date().toDateString()) return time;
  return `${d.toLocaleDateString(currentLocale(), { month: 'numeric', day: 'numeric' })} ${time}`;
}

/** One message from Echo : its small mark with "Echo · time" on one line, then the content over the whole width. */
export function EchoSaid({ at, children }: { at?: number; children: React.ReactNode }) {
  return (
    <View style={styles.msg}>
      <View style={styles.msgHead}>
        <EchoAvatar size={20} />
        <AppText tone="secondary" style={styles.meta}>
          <AppText style={styles.metaName}>Echo</AppText>
          {at ? ` · ${echoTime(at)}` : ''}
        </AppText>
      </View>
      {children}
    </View>
  );
}

/** A button on Echo's cards (.ec-btn): outlined pill; 'primary' filled with the accent; 'ghost' text only. */
export function EcButton({ label, onPress, kind }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        kind === 'primary' && { backgroundColor: colors.accent, borderColor: colors.accent },
        kind === 'ghost' && styles.ghost,
        pressed && { opacity: 0.8 },
      ]}
    >
      <AppText style={[styles.btnText, kind === 'primary' && { color: Skin.onMain }, kind === 'ghost' && { color: colors.textSecondary }]}>{label}</AppText>
    </Pressable>
  );
}

/** A card in Echo's thread (.ec-card): a title, a line, then its buttons. `ask` is the waiting-for-your-OK look. */
export function EchoCard({ title, text, ask, children }: { title: string; text?: string; ask?: boolean; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, ask && styles.ask]}>
      <AppText style={[styles.cardTitle, ask && { color: colors.accentText }]}>{title}</AppText>
      {text ? <AppText style={styles.cardText}>{text}</AppText> : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

/** The daily briefing (jobs.js digestView): a kicker with the date, the headline, one row per followed spot. */
export function DigestView({ job, followed }: { job: Job; followed?: Set<string> }) {
  const { t } = useTranslation();
  const zh = ((job.state as { language?: string }).language ?? currentLanguage()) === 'zh';
  const d = job.state.digest ?? {};
  return (
    <View style={styles.digest}>
      <AppText style={styles.kicker}>{`${zh ? '今日简报 · ' : "Today's briefing · "}${d.date ?? ''}`}</AppText>
      {d.headline ? <AppText style={styles.headline}>{d.headline}</AppText> : null}
      {(d.spots ?? []).map((r: DigestSpot) => {
        const color = r.phase && r.phase !== 'unknown' ? PHASE_COLOR[r.phase] : null;
        // Old briefings keep a spot that was unfollowed since: it is marked and dimmed (echo.js).
        const gone = followed && !followed.has(r.conversation_id);
        return (
          <View key={r.conversation_id + r.species} style={[styles.row, r.news && styles.news, gone && styles.gone]}>
            <View style={styles.top}>
              <AppText style={styles.name}>{`${r.water} · ${r.species}`}</AppText>
              {color ? (
                <View style={[styles.phase, { borderColor: color }]}>
                  <AppText style={[styles.phaseText, { color }]}>{(r.phase_changed ? (zh ? '进入' : 'Now ') : '') + t(`echo.phase.${r.phase}`)}</AppText>
                </View>
              ) : null}
              {gone ? (
                <View style={styles.goneTag}>
                  <AppText style={styles.goneText}>{t('echo.unfollowed')}</AppText>
                </View>
              ) : null}
            </View>
            {r.line ? <AppText style={styles.line}>{r.line}</AppText> : null}
            {(r.changes ?? [])
              .filter((c) => c.text !== r.line)
              .map((c) => (
                <AppText key={c.id} style={styles.line}>{`· ${c.text}`}</AppText>
              ))}
            {r.unread_text ? <AppText style={styles.line}>{`· ${r.unread_text}`}</AppText> : null}
            <AppText
              style={styles.go}
              onPress={() => router.push({ pathname: '/spot/[id]', params: { id: r.conversation_id, update: r.suggest?.join(',') ?? '' } })}
            >
              {r.suggest?.length
                ? t('echo.updateParts', { parts: r.suggest.map((p) => t(`plan.tab.${p}`)).join(zh ? '、' : ', ') })
                : zh
                  ? '回到这个钓点的方案 ›'
                  : 'Open this spot’s plan ›'}
            </AppText>
          </View>
        );
      })}
      {d.note ? <AppText style={styles.line}>{d.note}</AppText> : null}
    </View>
  );
}

export function PendingCard({ action, onApprove, onDismiss }: { action: PendingAction; onApprove: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <EchoCard ask title={t('echo.waiting')} text={action.label || action.tool}>
      <EcButton kind="primary" label={t('echo.approve')} onPress={onApprove} />
      <EcButton kind="ghost" label={t('echo.dismiss')} onPress={onDismiss} />
    </EchoCard>
  );
}

/** Only a tap identifies the reminder. Echo already knows the outcome from the answer. */
export function TripChoices({ choices, onPick }: { choices: TripChoice[]; onPick: (id: string | null) => void }) {
  const { t } = useTranslation();
  return (
    <EchoCard ask title={t('echo.whichTrip')}>
      {choices.map((trip) => (
        <EcButton
          key={trip.reminder_id}
          label={[trip.water, trip.date, trip.state, trip.species].filter(Boolean).join(' · ')}
          onPress={() => onPick(trip.reminder_id)}
        />
      ))}
      <EcButton label={t('common.cancel')} onPress={() => onPick(null)} kind="ghost" />
    </EchoCard>
  );
}

/**
 * A reminder (echo.js reminder()): license dates, the night before a trip, after it. After a trip (owner 12/11: Echo
 * owns it) the card offers Log the catch and Go over the trip, named by the day: today, yesterday, two days ago
 * (key ...:d0|d1|d2:after, owner 12/13). A conversation can hold trips to several waters: the followed spot in the key
 * says which one this card is for; when it is no longer followed and several fit, the angler is asked.
 */
export function ReminderCard({
  item,
  watches,
  onDone,
  onLookBack,
  onOpenLink,
}: {
  item: Reminder;
  watches: Watch[];
  onDone: () => void;
  onLookBack: (cid: string, when: string, outing: Outing) => void;
  onOpenLink: (url: string) => void;
}) {
  const { t } = useTranslation();
  const words = item.text[currentLanguage()] ?? item.text.en ?? item.text.zh ?? {};
  const trip = item.text.trip;
  const cid = trip ? trip.conversation_id : (item.url ?? '').match(/^\/#\/(?:c|post|today)\/(.+)$/)?.[1] ?? '';
  const after = /:after$/.test(item.key ?? '');
  const ago = Math.min(Number((item.key ?? '').match(/:d(\d):after$/)?.[1] ?? 0), 2);
  // trip:<followed spot>:<trip day>:d<days after>:after: the day the log is for, not the latest plan's
  const [, spot, date] = (item.key ?? '').match(/^trip:([^:]+):(\d{4}-\d\d-\d\d):/) ?? [];
  const watch = watches.find((w) => w.id === spot);
  const outing: Outing = trip ?? { date, water: watch?.trip.waterbody || watch?.trip.location, state: watch?.trip.state, job_id: watch?.job_id ?? undefined };
  const when = t(`echo.when.${ago}`);
  return (
    <EchoCard title={words.title ?? ''} text={words.body}>
      {after && cid ? <EcButton kind="primary" label={t('echo.logCatch')} onPress={() => void logFromPlan(cid, outing)} /> : null}
      {after && cid ? <EcButton label={t('echo.lookBack', { when })} onPress={() => void lookBackOn(cid, outing, (found) => onLookBack(cid, when, found))} /> : null}
      {!after && cid ? <EcButton label={t('echo.openConversation')} onPress={() => router.push({ pathname: '/spot/[id]', params: { id: cid } })} /> : null}
      {/^https?:/.test(item.url ?? '') ? <EcButton kind="primary" label={t('echo.openLink')} onPress={() => onOpenLink(item.url as string)} /> : null}
      <EcButton kind="ghost" label={t('echo.gotIt')} onPress={onDone} />
    </EchoCard>
  );
}

const styles = StyleSheet.create({
  msg: { gap: 6 },
  msgHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { fontSize: 12, lineHeight: 19 },
  metaName: { fontSize: 12, lineHeight: 19, fontWeight: '600' },
  btn: {
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: round(999),
    borderWidth: 1,
    borderColor: Skin.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: { borderColor: 'transparent', paddingHorizontal: 8 },
  btnText: { fontSize: 13, fontWeight: '600' },
  card: { backgroundColor: Skin.card, borderRadius: round(20), paddingVertical: 12, paddingHorizontal: 14 },
  ask: { borderWidth: 1, borderColor: Skin.line, backgroundColor: Skin.card },
  cardTitle: { fontWeight: '600', fontSize: 15 },
  cardText: { fontSize: 14, color: Skin.ink, marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  digest: { gap: 10 },
  kicker: { fontSize: 12, lineHeight: 19, letterSpacing: 1, color: Skin.ink, fontWeight: '700' },
  headline: { fontSize: 20, fontWeight: Skin.heavy, lineHeight: 24 },
  row: { padding: 12, borderRadius: round(20), backgroundColor: Skin.card, borderWidth: 1.5, borderColor: Skin.card },
  news: { borderColor: Skin.outline },
  gone: { opacity: 0.5 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontWeight: '600', fontSize: 14, lineHeight: 22, flexShrink: 1 },
  phase: { borderWidth: 1, borderRadius: round(999), paddingHorizontal: 8, paddingVertical: 2 },
  phaseText: { fontSize: 12, lineHeight: 19 },
  goneTag: { borderWidth: 1, borderColor: Skin.line, borderRadius: round(8), paddingHorizontal: 6, paddingVertical: 1, marginLeft: 'auto' },
  goneText: { fontSize: 11 },
  line: { fontSize: 14, color: Skin.ink, marginTop: 6, lineHeight: 20 },
  go: { marginTop: 8, fontSize: 13, lineHeight: 20, color: Skin.ink },
});
