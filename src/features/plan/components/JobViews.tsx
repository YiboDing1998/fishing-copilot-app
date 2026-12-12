import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { appRoute } from '@/services/api/echo';
import { plansApi } from '@/services/api/plans';
import type { Job, Source } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme } from '@/theme';
import { STAGES } from '../labels';
import { Markdown } from '../Markdown';
import { LinkText, StatusBadge } from './bits';

export function UserBubble({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.user, { backgroundColor: colors.userBubble }]}>
      <AppText>{text}</AppText>
    </View>
  );
}

export function AssistantBlock({ children, label }: { children: React.ReactNode; label?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.assistant}>
      <AppText variant="kicker" tone="accent">
        {label ?? t('chat.who')}
      </AppText>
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
 * A chat answer: Markdown text, what Echo did (a plan it started opens as a card), sources, and offers to make a full
 * plan. feedback=false hides "Was this helpful?" (Echo asks it only under its latest answer).
 */
export function AnswerView({
  job,
  onSend,
  label,
  feedback = true,
}: {
  job: Job;
  onSend: (text: string, opts?: { plan?: boolean; anyway?: boolean }) => void;
  label?: string;
  feedback?: boolean;
}) {
  const { t } = useTranslation();
  const s = job.state;
  const offers = s.plan_offers ?? (s.plan_offer ? [s.plan_offer] : []);
  const sources = Array.isArray(s.sources) ? s.sources.filter((x) => x && typeof x.url === 'string') : [];
  return (
    <AssistantBlock label={label}>
      <Markdown text={s.answer ?? ''} />
      {(s.echo?.done ?? []).map((a) => (
        <DoneAction key={a.text} text={a.text} link={a.link} />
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

/** Something Echo did for the user (echo_tools.py). A plan it started or updated is a card that opens the plan. */
function DoneAction({ text, link }: { text: string; link?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const to = appRoute(link);
  const open = to ? () => router.push({ pathname: to.pathname as never, params: { id: to.id } }) : undefined;
  if (to?.pathname !== '/spot/[id]')
    return (
      <AppText variant="small" tone="ok" onPress={open}>
        ✓ {text}
      </AppText>
    );
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      style={({ pressed }) => [styles.done, { backgroundColor: colors.accentSoft, borderColor: colors.accent, opacity: pressed ? 0.8 : 1 }]}
    >
      <AppText tone="accent" style={styles.flex}>
        ✓ {text}
      </AppText>
      <AppText variant="caption" tone="accent">
        {t('echo.openPlan')} ›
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
        {([1, -1] as const).map((v) => (
          <Pressable
            key={v}
            onPress={() => {
              setOpen(true);
              void save(v, note.trim());
            }}
            accessibilityRole="button"
            accessibilityLabel={t(v > 0 ? 'feedback.helpful' : 'feedback.notHelpful')}
            accessibilityState={{ selected: rating === v }}
            style={[styles.rate, { borderColor: rating === v ? colors.accent : colors.border }]}
          >
            <AppText>{v > 0 ? '👍' : '👎'}</AppText>
          </Pressable>
        ))}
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
  user: { alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  assistant: { gap: Spacing.sm },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
  },
  panel: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cands: { gap: 6, marginTop: 4 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  sources: { gap: 6 },
  feedback: { gap: Spacing.sm, marginTop: Spacing.xs },
  rate: { width: 40, height: 36, borderRadius: Radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
