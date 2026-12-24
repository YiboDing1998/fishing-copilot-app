import React, { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image } from 'expo-image';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import { Button } from '@/components/ui/button';
import { appRoute } from '@/services/api/echo';
import * as push from '@/services/push';
import { plansApi } from '@/services/api/plans';
import type { Job, Source } from '@/services/api/plan-types';
import { useAuthStore } from '@/stores/authStore';
import { Radius, Spacing, useTheme } from '@/theme';
import { STAGES } from '../labels';
import { Markdown } from '../Markdown';
import { LinkText, StatusBadge } from './bits';
import { PlanCard } from './PlanCard';
import { planLinks } from '../plan-links';
import { EchoAvatar } from '@/features/echo/EchoAvatar';

/** Inside Echo's thread (Echo's own mark and name) rather than a spot page's chat (bubbles). */
export const InEcho = createContext(false);

const WEEK_ZH = '日一二三四五六';
/** A day as the web app writes it (jobs.js dayWords): 12月15日 周二 / Tue, Dec 15. */
function dayWords(d: Date) {
  return currentLanguage() === 'zh'
    ? `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK_ZH[d.getDay()]}`
    : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
/** Dates in a message read as days (jobs.js niceDates): "2026-12-15" → 12月15日 周二. */
export function niceDates(text: string) {
  return text.replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g, (_, y, m, d) => dayWords(new Date(+y, +m - 1, +d)));
}
/** A message's time (jobs.js stamp): 今天 17:49, 昨天 09:12, 12月9日 周三 18:40. */
function stamp(t: number) {
  const zh = currentLanguage() === 'zh';
  const d = new Date(t * 1000);
  const clock = d.toLocaleTimeString(zh ? 'zh-CN' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: !zh });
  const days = Math.round((new Date(new Date().toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  return `${days === 0 ? (zh ? '今天' : 'Today') : days === 1 ? (zh ? '昨天' : 'Yesterday') : dayWords(d)} ${clock}`;
}

/** The angler's message on the right (shell.css .spot-thread .msg.user), its time above the text on a spot page. */
/** What the angler sent. With pictures and no words the server stores "[图片]" or "[Pictures]" as the text: not shown. */
export function UserBubble({ text, at, pictures = [] }: { text: string; at?: number; pictures?: string[] }) {
  const { colors } = useTheme();
  const words = pictures.length && /^\[(图片|Pictures)\]$/.test(text) ? '' : text;
  return (
    <View style={[styles.user, { backgroundColor: colors.userBubble }]}>
      {at ? <AppText style={styles.userTime}>{stamp(at)}</AppText> : null}
      {pictures.length ? (
        <View style={styles.userPictures}>
          {pictures.map((uri) => (
            <Image key={uri} source={uri} style={styles.userPicture} contentFit="cover" />
          ))}
        </View>
      ) : null}
      {words ? <AppText style={styles.userText}>{niceDates(words)}</AppText> : null}
    </View>
  );
}

/** An answer. On a spot page a bubble on the left with FISHING COPILOT over it (shell.css .spot-thread .msg.assistant);
 *  in Echo, Echo's mark and name on one line, then the content at full width. */
export function AssistantBlock({ children, label }: { children: React.ReactNode; label?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (useContext(InEcho)) {
    return (
      <View style={styles.assistant}>
        <View style={styles.head}>
          <EchoAvatar size={22} />
          <AppText variant="caption" style={styles.who}>
            {label ?? t('chat.who')}
          </AppText>
        </View>
        {children}
      </View>
    );
  }
  return (
    <View style={[styles.bubble, { borderColor: colors.border }]}>
      <AppText style={[styles.bubbleWho, { color: colors.accent }]}>{label ?? 'FISHING COPILOT'}</AppText>
      {children}
    </View>
  );
}

function useElapsed(started: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, Math.round((now - started) / 1000));
}

/** Stop: the plan's progress box has the web app's warm outlined button (.research-stop), a chat answer the light one. */
function StopButton({ jobId, plan }: { jobId: string; plan?: boolean }) {
  const { t } = useTranslation();
  const [stopping, setStopping] = useState(false);
  const press = () => {
    setStopping(true);
    plansApi.stop(jobId).catch(() => setStopping(false));
  };
  if (plan) {
    return (
      <Pressable onPress={press} disabled={stopping} accessibilityRole="button" style={styles.stopPlan}>
        <AppText style={styles.stopPlanText}>{stopping ? t('chat.stopping') : t('chat.stop')}</AppText>
      </Pressable>
    );
  }
  return <Button small variant="secondary" label={stopping ? t('chat.stopping') : t('chat.stop')} disabled={stopping} onPress={press} />;
}

/** While a job runs: a light "Thinking" view for chat answers, the step list for a trip plan. */
export function ProgressView({ job, started }: { job: Job; started: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const secs = useElapsed(started);
  const admin = useAuthStore((st) => st.admin);
  const s = job.state;
  const chat = s.mode === 'chat' || s.phase === 'intake' || s.phase === 'chat';
  if (chat) {
    const searches = (s.searches ?? []).slice(-4);
    return (
      <AssistantBlock>
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.head}>
            <ActivityIndicator color={colors.accent} size="small" />
            <AppText variant="body" style={styles.flex}>
              {t('chat.thinking')}
            </AppText>
            <AppText variant="small" tone="secondary">
              {secs}s
            </AppText>
            <StopButton jobId={job.id} />
          </View>
          {searches.map((q, i) => (
            <AppText key={i} variant="small" tone="secondary">
              ✓ {t('chat.searched', { query: q.query || 'the web' })}
            </AppText>
          ))}
        </View>
      </AssistantBlock>
    );
  }
  const done = new Set(s.done_stages ?? []);
  const current = s.phase === 'intake' ? 'intake' : s.stage;
  // Long links shortened to the site and the page's last part, so a line never runs off (jobs.js progressView)
  const short = (text: string) =>
    text.replace(/https?:\/\/(?:www\.)?([^/\s]+)(\/[^\s]*)?/g, (_, host: string, path?: string) => {
      const last = (path ?? '').split('/').filter(Boolean).pop() ?? '';
      return last ? `${host} › ${decodeURIComponent(last).replace(/[_-]+/g, ' ').slice(0, 48)}` : host;
    });
  const read = Object.values(s.sources ?? {}).filter((x) => (x as { state?: string }).state === 'read').length;
  return (
    <AssistantBlock>
      {/* dashboard.css .research-progress */}
      <LinearGradient colors={['#192e28', '#101e1b']} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.progress}>
        <View style={styles.head}>
          <AppText style={styles.progressTitle}>{t('chat.researching')}</AppText>
          <StopButton jobId={job.id} plan />
        </View>
        <View style={styles.tasks}>
          {STAGES.map((key) => {
            const isDone = done.has(key);
            const on = isDone || key === current;
            return (
              <View key={key} style={styles.stage}>
                <AppText style={[styles.marker, { color: on ? colors.accent : '#91a69a' }]}>{isDone ? '✓' : key === current ? '●' : '○'}</AppText>
                <AppText style={[styles.task, { color: on ? '#dce9de' : '#91a69a' }]}>{t(`stage.${key}`)}</AppText>
              </View>
            );
          })}
        </View>
        {(s.candidates ?? []).length ? (
          <View style={styles.cands}>
            {[...(s.candidates ?? [])]
              .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
              .map((c) => (
                <View key={c.id} style={styles.head}>
                  <AppText style={[styles.flex, styles.task]}>
                    {c.rank ? `#${c.rank} ` : ''}
                    {c.name}
                  </AppText>
                  <StatusBadge status={c.status} />
                </View>
              ))}
          </View>
        ) : null}
        {/* Owner 12/19: the server's own step log (in English) is for admins; anglers see the translated steps above. */}
        {admin ? (
          <View style={styles.log}>
            {job.events.slice(-6).map((e, i) => (
              <AppText key={i} style={styles.logLine}>
                {short(e.message)}
              </AppText>
            ))}
          </View>
        ) : null}
        <AppText style={styles.elapsed}>
          {t('chat.elapsed', { time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, reports: (s.reports ?? []).length, read })}
        </AppText>
      </LinearGradient>
      {s.trip || s.refresh ? <NotifyOffer /> : null}
    </AssistantBlock>
  );
}

/** While a plan is made: one small button, shown only when notifications are off but could be on (push.js offerButton). */
function NotifyOffer() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [state, setState] = useState<'hidden' | 'offer' | 'done' | string>('hidden');
  useEffect(() => {
    if (push.blocker()) return;
    void push.isOn().then(
      (on) => setState(on ? 'hidden' : 'offer'),
      () => undefined,
    );
  }, []);
  if (state === 'hidden') return null;
  if (state === 'done') return <AppText style={[styles.notifyDone, { color: colors.accentText }]}>{t('push.willNotify')}</AppText>;
  if (state !== 'offer') return <AppText style={[styles.notifySub, { color: colors.muted }]}>{t(state, { defaultValue: state })}</AppText>;
  return (
    <View style={styles.notify}>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          push.turnOn().then(
            () => setState('done'),
            (err: Error) => setState(err.message),
          )
        }
        style={[styles.notifyBtn, { borderColor: '#3e5d52', backgroundColor: '#132220' }]}
      >
        <AppText style={styles.notifyText}>{t('push.offer')}</AppText>
      </Pressable>
      <AppText style={[styles.notifySub, { color: colors.muted }]}>{t('push.offerSub')}</AppText>
    </View>
  );
}

/** A question before the work starts (jobs.js clarification): each answer a row with a round mark; the pick is ticked
 *  and the others fade. */
export function ClarifyCard({ job, onSend }: { job: Job; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <AssistantBlock label={t('chat.quickQuestion')}>
      <AppText style={styles.question}>{niceDates(job.state.question ?? '')}</AppText>
      <View style={styles.options}>
        {(job.state.options ?? []).map((o) => {
          const on = chosen === o;
          return (
            <Pressable
              key={o}
              disabled={!!chosen}
              onPress={() => {
                setChosen(o);
                onSend(o);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.option, on && { backgroundColor: '#1f3127', borderColor: 'rgba(181,234,121,.6)' }, chosen && !on && styles.notChosen]}
            >
              <View style={[styles.radio, on ? { borderColor: colors.accent, backgroundColor: 'transparent' } : { borderColor: colors.muted }]}>
                {on ? <AppText style={[styles.tick, { color: colors.accent }]}>✓</AppText> : null}
              </View>
              <AppText style={styles.optionText}>{niceDates(o)}</AppText>
            </Pressable>
          );
        })}
      </View>
    </AssistantBlock>
  );
}

function SourcesList({ sources }: { sources: Source[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ordered = [...sources.filter((s) => s.cited), ...sources.filter((s) => !s.cited)];
  return (
    <View style={styles.sources}>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button">
        <AppText variant="caption" tone="accent">
          {t('chat.sources', { count: sources.length })} {open ? '▴' : '▾'}
        </AppText>
      </Pressable>
      {open ? ordered.map((s, i) => <LinkText key={i} url={s.url} label={s.title || s.url} />) : null}
    </View>
  );
}

/**
 * A chat answer: Markdown text, what Echo did, a PlanCard for each plan it links to, sources, and offers to make a full
 * plan. feedback=false hides "Was this helpful?" (Echo asks it only under its latest answer).
 */
export function AnswerView({
  job,
  onSend,
  label,
  feedback = true,
  plans: showPlan = () => true,
}: {
  job: Job;
  onSend: (text: string, opts?: { plan?: boolean; anyway?: boolean; from?: string }) => void;
  label?: string;
  feedback?: boolean;
  /** Which of the plans this answer mentions get their card here (Echo shows each plan once). */
  plans?: (id: string) => boolean;
}) {
  const { t } = useTranslation();
  const s = job.state;
  const offers = s.plan_offers ?? (s.plan_offer ? [s.plan_offer] : []);
  const sources = Array.isArray(s.sources) ? s.sources.filter((x) => x && typeof x.url === 'string') : [];
  const plans = planLinks(job).filter((p) => showPlan(p.id));
  return (
    <AssistantBlock label={label}>
      <Markdown text={s.answer ?? ''} />
      {(s.echo?.done ?? []).map((a) => (
        <DoneAction key={a.text} text={a.text} link={a.link} />
      ))}
      {plans.map((p) => (
        <PlanCard key={p.id} id={p.id} fallback={p.text} />
      ))}
      {sources.length ? <SourcesList sources={sources} /> : null}
      {offers.map((o) => (
        <Button
          key={o.label}
          variant="secondary"
          small
          label={t('chat.makePlan', { label: o.label })}
          onPress={() => onSend(o.request, { plan: true, anyway: !!o.anyway, from: job.id })}
        />
      ))}
      {feedback && !s.off_topic ? <FeedbackBar job={job} /> : null}
    </AssistantBlock>
  );
}

/** Something Echo did for the user (echo_tools.py); a plan it started or updated also gets a PlanCard below. */
function DoneAction({ text, link }: { text: string; link?: string }) {
  const { colors } = useTheme();
  const to = appRoute(link);
  return (
    <Pressable
      onPress={to ? () => router.push({ pathname: to.pathname as never, params: { id: to.id } }) : undefined}
      disabled={!to}
      style={[styles.done, { backgroundColor: colors.accentSoft }]}
    >
      <Check size={13} color={colors.ok} strokeWidth={3} />
      <AppText variant="small" tone="ok" style={styles.doneText}>
        {text}
      </AppText>
    </Pressable>
  );
}

/** Was this helpful? 👍 / 👎 and an optional note (read by the team on the admin page). plan: asks about the plan. */
/** "Was this helpful?" with 👍 / 👎 and a note (the web app's jobs.js feedbackBar). */
export function FeedbackBar({ job }: { job: Job; plan?: boolean }) {
  const { t } = useTranslation();
  const [rating, setRating] = useState<0 | 1 | -1>(job.feedback?.rating ?? 0);
  const [note, setNote] = useState(job.feedback?.comment ?? '');
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(job.feedback ? t('feedback.thanks') : t('feedback.ask'));

  const save = async (value: 1 | -1, comment: string) => {
    setRating(value);
    try {
      await plansApi.feedback(job.id, value, comment);
      setLabel(t('feedback.thanks'));
    } catch (err) {
      setLabel(t('feedback.failed', { message: (err as Error).message }));
    }
  };
  return (
    <View style={styles.rateBar}>
      <AppText tone="secondary" style={styles.rateLabel}>
        {label}
      </AppText>
      {([1, -1] as const).map((v) => {
        const on = rating === v;
        return (
          <Pressable
            key={v}
            onPress={() => {
              setOpen(true);
              void save(v, note.trim());
            }}
            accessibilityRole="button"
            accessibilityLabel={t(v > 0 ? 'feedback.helpful' : 'feedback.notHelpful')}
            accessibilityState={{ selected: on }}
            style={[styles.rateBtn, on && styles.rateOn]}
          >
            <AppText style={styles.rateEmoji}>{v > 0 ? '👍' : '👎'}</AppText>
          </Pressable>
        );
      })}
      {open ? (
        <View style={styles.rateNote}>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t(rating < 0 ? 'feedback.whatWrong' : 'feedback.whatGood')}
            placeholderTextColor="#7F948D"
            maxLength={2000}
            multiline
            style={styles.rateInput}
          />
          <Pressable
            onPress={() => {
              if (rating) void save(rating, note.trim());
              setOpen(false);
            }}
            style={styles.rateSend}
          >
            <AppText style={styles.rateSendText}>{t('common.send')}</AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  userPictures: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  userPicture: { width: 88, height: 88, borderRadius: 10 },
  // shell.css .notify-offer / .notify-btn / .notify-sub / .notify-done
  notify: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 },
  notifyBtn: { paddingVertical: 9, paddingHorizontal: 14, borderWidth: 1, borderRadius: 99 },
  notifyText: { fontSize: 13 },
  notifySub: { fontSize: 12, marginTop: 10 },
  notifyDone: { fontSize: 13, marginTop: 10 },
  rateBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 14 },
  rateLabel: { fontSize: 13 },
  rateBtn: { borderWidth: 1, borderColor: '#29403C', borderRadius: 20, paddingVertical: 4, paddingHorizontal: 11 },
  rateOn: { backgroundColor: '#24402F', borderColor: '#B5EA79' },
  rateEmoji: { fontSize: 15, lineHeight: 20 },
  rateNote: { flexDirection: 'row', gap: 8, width: '100%', alignItems: 'flex-end' },
  rateInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#172624',
    borderWidth: 1,
    borderColor: '#365048',
    borderRadius: 10,
    color: '#E7EEEA',
    fontSize: 13,
    padding: 9,
  },
  rateSend: { backgroundColor: '#B5EA79', borderRadius: 9, paddingVertical: 9, paddingHorizontal: 14 },
  rateSendText: { fontWeight: '700', color: '#183018' },
  user: { alignSelf: 'flex-end', maxWidth: '78%', borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  userTime: { textAlign: 'right', fontSize: 11, lineHeight: 14, color: 'rgba(231,238,234,.5)', marginBottom: 3 },
  userText: { fontSize: 15, lineHeight: 23 },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    borderWidth: 1,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#111e1e',
    gap: 6,
  },
  bubbleWho: { fontSize: 11, letterSpacing: 1.2, fontWeight: '700', textTransform: 'uppercase' },
  stopPlan: { borderWidth: 1, borderColor: '#987367', borderRadius: 8, backgroundColor: '#2a2822', paddingVertical: 8, paddingHorizontal: 13 },
  stopPlanText: { color: '#f4d0bf', fontSize: 12 },
  progress: { borderWidth: 1, borderColor: '#385347', borderRadius: 15, padding: 23 },
  progressTitle: { flex: 1, color: '#e9f7e9', fontSize: 17, fontWeight: '800' },
  tasks: { gap: 8, marginVertical: 16 },
  marker: { width: 15, textAlign: 'center', fontSize: 13 },
  task: { fontSize: 13 },
  log: { gap: 3 },
  logLine: { fontSize: 12, lineHeight: 17, color: '#a9c1b3' },
  elapsed: { borderTopWidth: 1, borderTopColor: '#30473c', paddingTop: 12, marginTop: 12, color: '#a4b7ac', fontSize: 11 },
  question: { fontSize: 15, lineHeight: 24, marginBottom: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 7, padding: 8, borderWidth: 1.5, borderColor: 'transparent' },
  notChosen: { opacity: 0.45 },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, backgroundColor: '#172625', alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 11, fontWeight: '700', lineHeight: 13 },
  optionText: { flex: 1, fontSize: 14.5, lineHeight: 22 },
  assistant: { gap: Spacing.sm },
  panel: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  cands: { gap: 6, marginTop: 4 },
  options: { gap: 2 },
  sources: { gap: 6 },
  feedback: { gap: Spacing.sm, marginTop: Spacing.xs },
  rate: { width: 32, height: 32, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  who: { fontWeight: '700' },
  done: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 5 },
  doneText: { fontWeight: '600' },
});
