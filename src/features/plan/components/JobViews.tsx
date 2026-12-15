import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { appRoute } from '@/services/api/echo';
import * as push from '@/services/push';
import { plansApi } from '@/services/api/plans';
import type { Job, Source } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme } from '@/theme';
import { STAGES } from '../labels';
import { Markdown } from '../Markdown';
import { LinkText, StatusBadge } from './bits';
import { PlanCard } from './PlanCard';
import { planLinks } from '../plan-links';
import { EchoAvatar } from '@/features/echo/EchoAvatar';

export function UserBubble({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.user, { backgroundColor: colors.userBubble }]}>
      <AppText>{text}</AppText>
    </View>
  );
}

/** An answer: Echo's mark and name on one line (as on Echo's cards), then the content at full width. */
export function AssistantBlock({ children, label }: { children: React.ReactNode; label?: string }) {
  const { t } = useTranslation();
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

function useElapsed(started: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return Math.max(0, Math.round((now - started) / 1000));
}

function StopButton({ jobId }: { jobId: string }) {
  const { t } = useTranslation();
  const [stopping, setStopping] = useState(false);
  return (
    <Button
      small
      variant="secondary"
      label={stopping ? t('chat.stopping') : t('chat.stop')}
      disabled={stopping}
      onPress={() => {
        setStopping(true);
        plansApi.stop(jobId).catch(() => setStopping(false));
      }}
    />
  );
}

/** While a job runs: a light "Thinking" view for chat answers, the step list for a trip plan. */
export function ProgressView({ job, started }: { job: Job; started: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const secs = useElapsed(started);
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
  const lastEvents = job.events.slice(-3);
  return (
    <AssistantBlock>
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.head}>
          <AppText variant="h3" style={styles.flex}>
            {t('chat.researching')}
          </AppText>
          <StopButton jobId={job.id} />
        </View>
        {STAGES.map((key) => {
          const isDone = done.has(key);
          const active = key === current;
          return (
            <View key={key} style={styles.stage}>
              <AppText variant="body" style={{ color: isDone ? colors.ok : active ? colors.accentText : colors.muted, width: 18 }}>
                {isDone ? '✓' : active ? '●' : '○'}
              </AppText>
              <AppText style={{ color: isDone || active ? colors.text : colors.textSecondary }}>{t(`stage.${key}`)}</AppText>
            </View>
          );
        })}
        {(s.candidates ?? []).length ? (
          <View style={styles.cands}>
            {[...(s.candidates ?? [])]
              .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
              .map((c) => (
                <View key={c.id} style={styles.head}>
                  <AppText variant="small" style={styles.flex}>
                    {c.rank ? `#${c.rank} ` : ''}
                    {c.name}
                  </AppText>
                  <StatusBadge status={c.status} />
                </View>
              ))}
          </View>
        ) : null}
        {lastEvents.map((e, i) => (
          <AppText key={i} variant="small" tone="secondary" numberOfLines={1}>
            {e.message}
          </AppText>
        ))}
        <AppText variant="small" tone="secondary">
          {t('chat.elapsed', { time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, reports: (s.reports ?? []).length })}
        </AppText>
        <AppText variant="small" tone="secondary">
          {t('chat.leaveNote')}
        </AppText>
      </View>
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
    void push.isOn().then((on) => setState(on ? 'hidden' : 'offer'), () => undefined);
  }, []);
  if (state === 'hidden') return null;
  if (state === 'done') return <AppText style={[styles.notifyDone, { color: colors.accentText }]}>{t('push.willNotify')}</AppText>;
  if (state !== 'offer') return <AppText style={[styles.notifySub, { color: colors.muted }]}>{t(state, { defaultValue: state })}</AppText>;
  return (
    <View style={styles.notify}>
      <Pressable
        accessibilityRole="button"
        onPress={() => push.turnOn().then(() => setState('done'), (err: Error) => setState(err.message))}
        style={[styles.notifyBtn, { borderColor: '#3e5d52', backgroundColor: '#132220' }]}
      >
        <AppText style={styles.notifyText}>{t('push.offer')}</AppText>
      </Pressable>
      <AppText style={[styles.notifySub, { color: colors.muted }]}>{t('push.offerSub')}</AppText>
    </View>
  );
}

export function ClarifyCard({ job, onSend }: { job: Job; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <AssistantBlock label={t('chat.quickQuestion')}>
      <AppText variant="body">{job.state.question}</AppText>
      <View style={styles.options}>
        {(job.state.options ?? []).map((o) => (
          <Chip
            key={o}
            label={o}
            selected={chosen === o}
            onPress={
              chosen
                ? undefined
                : () => {
                    setChosen(o);
                    onSend(o);
                  }
            }
          />
        ))}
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
  onSend: (text: string, opts?: { plan?: boolean; anyway?: boolean }) => void;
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
          onPress={() => onSend(o.request, { plan: true, anyway: !!o.anyway })}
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
  user: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  assistant: { gap: Spacing.sm },
  panel: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cands: { gap: 6, marginTop: 4 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  sources: { gap: 6 },
  feedback: { gap: Spacing.sm, marginTop: Spacing.xs },
  rate: { width: 32, height: 32, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  who: { fontWeight: '700' },
  done: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 5 },
  doneText: { fontWeight: '600' },
});
