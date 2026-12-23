import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Check, ChevronRight, Paperclip, ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { appRoute } from '@/services/api/echo';
import { plansApi } from '@/services/api/plans';
import type { Job, Source } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme } from '@/theme';
import { STAGES } from '../labels';
import { Markdown } from '../Markdown';
import { LinkText, StatusBadge } from './bits';
import { PlanCard } from './PlanCard';
import { splitAttachments } from '../attachments';
import { planLinks } from '../plan-links';
import { EchoAvatar } from '@/features/echo/EchoAvatar';

/** What the angler wrote, and under it the things attached to it; a plan or a post opens on tap. */
export function UserBubble({ text: message }: { text: string }) {
  const { colors } = useTheme();
  const { text, items } = splitAttachments(message);
  return (
    <View style={styles.sent}>
      {text ? (
        <View style={[styles.user, { backgroundColor: colors.userBubble }]}>
          <AppText>{text}</AppText>
        </View>
      ) : null}
      {items.map((a, i) => {
        const to = appRoute(a.link);
        return (
          <Pressable
            key={i}
            disabled={!to}
            onPress={() => to && router.push({ pathname: to.pathname as '/spot/[id]', params: { id: to.id } })}
            accessibilityRole={to ? 'link' : undefined}
            style={[styles.attached, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Paperclip size={14} color={colors.accentText} style={styles.noShrink} />
            <AppText variant="caption" tone={to ? 'accent' : 'default'} style={styles.shrink}>
              {a.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** An answer: Echo's mark and name on one line (as on Echo's cards), then the content at full width. */
export function AssistantBlock({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <View style={styles.assistant}>
      <View style={styles.head}>
        <EchoAvatar size={22} />
        <AppText variant="caption" style={styles.who}>
          {t('chat.who')}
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
    </AssistantBlock>
  );
}

/** A question Echo needs answered first. Once answered it is only the question: the answer is the next bubble. */
export function ClarifyCard({ job, answered, onSend }: { job: Job; answered: boolean; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const options = job.state.options ?? [];
  return (
    <AssistantBlock>
      <AppText variant="h3">{job.state.question}</AppText>
      {!answered && options.length ? (
        <>
          <View style={[styles.choices, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {options.map((o, i) => (
              <Pressable
                key={o}
                onPress={() => onSend(o)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.choice,
                  i ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider } : null,
                  pressed && { backgroundColor: colors.surfaceRaised },
                ]}
              >
                <AppText variant="body" style={styles.flex}>
                  {o}
                </AppText>
                <ChevronRight size={18} color={colors.accentText} />
              </Pressable>
            ))}
          </View>
          <AppText variant="small" tone="secondary">
            {t('chat.orType')}
          </AppText>
        </>
      ) : null}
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
  feedback = true,
  plans: showPlan = () => true,
}: {
  job: Job;
  onSend: (text: string, opts?: { plan?: boolean; anyway?: boolean }) => void;
  feedback?: boolean;
  /** Which of the plans this answer mentions get their card here (Echo shows each plan once). */
  plans?: (id: string) => boolean;
}) {
  const { t } = useTranslation();
  const s = job.state;
  const offers = s.plan_offers ?? (s.plan_offer ? [s.plan_offer] : []);
  const sources = Array.isArray(s.sources) ? s.sources.filter((x) => x && typeof x.url === 'string') : [];
  const plans = planLinks(job).filter((p) => showPlan(p.id));
  // A plan with its card right below needs no "done" line as well.
  const done = (s.echo?.done ?? []).filter((a) => !plans.some((p) => p.id === appRoute(a.link)?.id));
  return (
    <AssistantBlock>
      <Markdown text={s.answer ?? ''} />
      {done.map((a) => (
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

/** Something Echo did for the user (echo_tools.py). */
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
export function FeedbackBar({ job, plan }: { job: Job; plan?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [rating, setRating] = useState<0 | 1 | -1>(job.feedback?.rating ?? 0);
  const [note, setNote] = useState(job.feedback?.comment ?? '');
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(job.feedback ? t('feedback.thanks') : t(plan ? 'feedback.askPlan' : 'feedback.ask'));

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
    <View style={styles.feedback}>
      <View style={styles.head}>
        <AppText variant="small" tone="secondary" style={styles.flex}>
          {label}
        </AppText>
        {([1, -1] as const).map((v) => {
          const Icon = v > 0 ? ThumbsUp : ThumbsDown;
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
            hitSlop={6}
            style={({ pressed }) => [
              styles.rate,
              { backgroundColor: on ? colors.accentSoft : 'transparent', borderColor: on ? colors.accent : colors.border },
              pressed && styles.pressed,
            ]}
          >
            <Icon size={15} color={on ? colors.accentText : colors.textSecondary} strokeWidth={2.2} />
          </Pressable>
          );
        })}
      </View>
      {open ? (
        <View style={styles.head}>
          <TextField value={note} onChangeText={setNote} placeholder={t(rating < 0 ? 'feedback.whatWrong' : 'feedback.whatGood')} maxLength={2000} />
          <Button
            small
            label={t('common.send')}
            onPress={() => {
              if (rating) void save(rating, note.trim());
              setOpen(false);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sent: { alignItems: 'flex-end', gap: 6 },
  attached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: '85%',
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: Spacing.sm,
  },
  shrink: { flexShrink: 1 },
  noShrink: { flexShrink: 0 },
  user: { maxWidth: '85%', borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  assistant: { gap: Spacing.sm },
  panel: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cands: { gap: 6, marginTop: 4 },
  choices: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  choice: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: 12 },
  sources: { gap: 6 },
  feedback: { gap: Spacing.sm, marginTop: Spacing.xs },
  rate: { width: 32, height: 32, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  who: { fontWeight: '700' },
  done: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 5 },
  doneText: { fontWeight: '600' },
});
