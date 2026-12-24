import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import Constants from 'expo-constants';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { t as translate } from 'i18next';
import { currentLanguage, currentLocale } from '@/i18n';
import { serverText } from '@/i18n/server-text';
import { echoPicturesApi } from '@/services/api/echo-pictures';
import { plansApi } from '@/services/api/plans';
import type { Conversation, Job, PlanTab } from '@/services/api/plan-types';
import { fisheryKey, watchesApi, type Watch } from '@/services/api/watches';
import { Skin, Spacing, useTheme } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { arrangeConversation, type Arranged } from './arrange';
import { AnswerView, AssistantBlock, ClarifyCard, FeedbackBar, FoundReports, ProgressView, UserBubble } from './components/JobViews';
import { PlanDashboard } from './components/PlanDashboard';
import { PlanHeader } from './components/PlanHeader';
import { Composer, useComposer } from '../echo/Composer';
import type { Picture } from '../echo/usePictures';
import { Fold } from './components/bits';
import { VerdictCard } from './components/VerdictCard';
import { usePlanInLanguage } from './plan-text';
import { useJobPolling } from './useJobPolling';

type SendOptions = { plan?: boolean; anyway?: boolean; from?: string };

/** A plan inside the chat: an earlier one, or one still being made. */
function PlanInLanguage({ job, onSend }: { job: Job; onSend: (text: string) => void }) {
  const { state } = usePlanInLanguage(job);
  return (
    <>
      <PlanHeader state={state} />
      <PlanDashboard state={state} jobId={job.id} onSend={onSend} />
    </>
  );
}

/** A plan's daily update in one line: when, and what changed (spot.js updateLine). */
function updateLine(job: Job) {
  const at = new Date((job.updated ?? job.created ?? 0) * 1000);
  const when = at.toLocaleString(currentLocale(), { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const change = (job.state.changes ?? []).find((c) => !/没有相关的新帖|no new posts/i.test(c));
  return `${translate('spot.autoUpdate')} · ${when} · ${change ?? translate('spot.noChange')}`;
}

/** Results as they arrive (jobs.js preview): once spots are found, the plan so far shows under the progress. */
function EarlyResults({ job, onSend }: { job: Job; onSend: (text: string) => void }) {
  const s = job.state;
  if (s.mode === 'chat' || s.refresh || !s.done_stages?.includes('discovery') || !s.candidates?.length) return null;
  const state = { ...s, gaps: [] }; // what could not be verified is not final either
  return (
    <AssistantBlock>
      <AppText style={styles.early}>{serverText('Early results · still checking — this fills in as each step finishes.')}</AppText>
      <PlanHeader state={state} running />
      <PlanDashboard state={state} jobId={job.id} onSend={onSend} />
    </AssistantBlock>
  );
}

/** One spot (#/c/<conversation> on the web): the latest plan's verdict and tabs, earlier plans, then questions. */
export function SpotScreen() {
  // update: the parts a daily briefing found out of date ("conditions,reports"), picked already in the card on top
  const { id, update: suggested } = useLocalSearchParams<{ id: string; update?: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [arranged, setArranged] = useState<Arranged | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [following, setFollowing] = useState<Watch | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ text: string; pictures: string[] } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState<Record<string, string[]>>({}); // pictures, by the job they were sent with
  const composer = useComposer(setSendError);
  const scroll = useRef<ScrollViewInstance>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [data, watches, pictures] = await Promise.all([
        plansApi.get(id),
        watchesApi.list().catch(() => [] as Watch[]),
        echoPicturesApi.sent(id).catch(() => ({})),
      ]);
      const next = arrangeConversation(data.conversation.messages, data.jobs);
      setConversation(data.conversation);
      setArranged(next);
      setRunningId(next.running);
      setSent(pictures);
      setPending(null);
      setError(null);
      const trip = next.latest?.state.trip;
      setFollowing(trip ? (watches.find((w) => w.conversation_id === id && w.fishery === fisheryKey(trip)) ?? null) : null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const latest = usePlanInLanguage(arranged?.latest);
  const { job: live, started } = useJobPolling(runningId, () => {
    setRunningId(null);
    void load();
  });

  useEffect(() => {
    if (pending || live) setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [pending, live]);

  // With pictures Echo answers, looking at this plan; the plan itself does not change. They cannot start a plan.
  const ask = async (text: string, withPictures: Picture[] = [], opts?: SendOptions) => {
    const message = text.trim();
    if ((!message && !withPictures.length) || runningId || !id) return;
    composer.clear();
    setPending({ text: message, pictures: withPictures.map((p) => p.uri) });
    setSendError(null);
    try {
      const res = await plansApi.start({
        message,
        conversationId: id,
        forcePlan: opts?.plan,
        planAnyway: opts?.anyway,
        fromJob: opts?.from,
        pictures: withPictures.length ? withPictures.map((p) => p.id ?? '') : undefined,
        language: currentLanguage(),
      });
      setRunningId(res.job_id);
    } catch (err) {
      setPending(null);
      composer.put(text, withPictures);
      if (needsAccount(err)) showError(err);
      else setSendError((err as Error).message);
    }
  };
  const send = (text: string, opts?: SendOptions) => ask(text, [], opts);

  const update = useCallback(
    async (date: string, tabs?: PlanTab[]) => {
      if (!latest) return;
      try {
        await plansApi.refresh(latest.id, date, currentLanguage(), tabs);
        await load();
      } catch (err) {
        showError(err); // the button may be far above the line where a failed message shows
      }
    },
    [latest, load],
  );

  const toggleFollow = async () => {
    if (!latest) return;
    try {
      if (following) await watchesApi.unfollow(following.id);
      else await watchesApi.follow(latest.id);
      await load();
    } catch (err) {
      setSendError((err as Error).message);
    }
  };

  if (error && !conversation)
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <NavHeader title="" />
        <ErrorView message={error} onRetry={load} />
      </View>
    );
  if (!arranged || !conversation)
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]}>
        <NavHeader title="" />
        <LoadingView />
      </View>
    );

  const trip = latest?.state.trip ?? {};
  const rec = latest?.state.recommendation ?? {};
  const primary = latest?.state.candidates?.find((c) => c.id === rec.primary_id);
  // A plan with no spot open today can be followed too (owner 12/9): Echo keeps an eye on it until it is fishable.
  const canFollow = latest?.status === 'done' && !!trip.species && (rec.kind === 'fishing' || rec.kind === 'scouting' || rec.kind === 'none');
  const renderJob = (job: Job, at?: number, picked?: string) => {
    if (job.status === 'clarify') return <ClarifyCard job={job} onSend={send} at={at} picked={picked} />;
    if (job.status === 'answered') return <AnswerView job={job} onSend={send} at={at} />;
    if (job.status === 'failed' && !job.state.candidates?.length)
      return (
        <AssistantBlock at={at}>
          <AppText tone="bad">{t('chat.failed', { error: serverText(job.error) || '?' })}</AppText>
        </AssistantBlock>
      );
    return (
      <AssistantBlock at={at}>
        {job.status === 'stopped' ? (
          <AppText tone="warn">{serverText('Research was stopped. Findings saved so far are shown. Send “continue” to resume.')}</AppText>
        ) : null}
        {job.status === 'failed' ? (
          <AppText tone="bad">{`${serverText('Research hit an error; findings saved so far are shown.')} ${serverText(job.error)}`}</AppText>
        ) : null}
        <PlanInLanguage job={job} onSend={send} />
        <FeedbackBar job={job} />
      </AssistantBlock>
    );
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <NavHeader
        title={primary?.name || trip.waterbody || trip.location || conversation.title}
        subtitle={[primary ? trip.waterbody || trip.location : '', trip.species].filter(Boolean).join(' · ')}
        right={
          canFollow ? (
            <Pressable
              onPress={toggleFollow}
              accessibilityRole="button"
              accessibilityState={{ selected: !!following }}
              style={[styles.follow, following && { backgroundColor: Skin.ink }]}
            >
              <AppText style={[styles.followText, following && { color: Skin.onInk }]}>{t(following ? 'spot.following' : 'spot.follow')}</AppText>
            </Pressable>
          ) : undefined
        }
      />
      <KeyboardChatScrollView ref={scroll} offset={insets.bottom} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {live?.state.refresh ? <ProgressView job={live} started={started} /> : null}
        {latest?.state.auto_update ? <AppText style={styles.banner}>{updateLine(latest)}</AppText> : null}
        {latest ? (
          <>
            <VerdictCard key={suggested} job={latest} suggested={suggested} onUpdate={latest.status === 'done' ? update : undefined} />
            <PlanDashboard state={latest.state} jobId={latest.id} onSend={send} />
            {['done', 'stopped', 'failed'].includes(latest.status) ? <FeedbackBar job={latest} /> : null}
          </>
        ) : null}

        {arranged.older.length ? (
          <View style={styles.older}>
            <Fold first title={`${serverText('Earlier plans')} (${arranged.older.length})`}>
              {arranged.older.map((job) => (
                <Fold
                  key={job.id}
                  title={
                    job.state.auto_update ? updateLine(job) : job.state.trip?.date ? t('spot.planFor', { date: dayLabel(job.state.trip.date) }) : t('spot.plan')
                  }
                >
                  {renderJob(job)}
                </Fold>
              ))}
            </Fold>
          </View>
        ) : null}

        {/* shell.css .spot-thread: a line between the plan and the chat under it */}
        {arranged.thread.length || pending || live ? <View style={[styles.threadLine, { backgroundColor: colors.border }]} /> : null}
        {arranged.thread.length && latest ? <AppText style={styles.threadTitle}>{t('spot.questions')}</AppText> : null}
        {arranged.thread.map((item) =>
          item.kind === 'user' ? (
            <UserBubble key={item.key} text={item.text} at={item.at} pictures={item.jobId ? sent[item.jobId] : undefined} />
          ) : item.kind === 'job' ? (
            <View key={item.key}>{renderJob(item.job, item.at, item.picked)}</View>
          ) : (
            <AssistantBlock key={item.key} at={item.at}>
              <AppText>{item.text}</AppText>
            </AssistantBlock>
          ),
        )}
        {pending ? <UserBubble text={pending.text} pictures={pending.pictures} /> : null}
        {live && !live.state.refresh ? (
          <>
            <ProgressView job={live} started={started} />
            {live.state.mode !== 'chat' ? <FoundReports job={live} /> : null}
            <EarlyResults job={live} onSend={send} />
          </>
        ) : null}
        {sendError ? <AppText tone="bad">{t(sendError, { defaultValue: sendError })}</AppText> : null}
      </KeyboardChatScrollView>

      {/* The composer (spot page): questions to ask, the box with Send, the AI note. Moves with the keyboard. */}
      <KeyboardStickyView
        offset={{ opened: insets.bottom }}
        style={[styles.composer, { paddingBottom: insets.bottom + 8, backgroundColor: colors.background }]}
      >
        <Composer
          state={composer}
          hints={runningId ? [] : arranged.nextQuestions}
          placeholder={t('spot.ask')}
          busy={!!runningId}
          onSend={(text, pics) => void ask(text, pics)}
        />
        <AppText style={styles.note}>
          {t('chat.disclaimer')}
          {Constants.expoConfig?.version ? <AppText style={[styles.note, styles.build]}>{`  v${Constants.expoConfig.version}`}</AppText> : null}
        </AppText>
      </KeyboardStickyView>
    </View>
  );
}

const styles = StyleSheet.create({
  threadLine: { height: 1, marginTop: 10, marginBottom: 4 },
  threadTitle: { fontSize: 12, lineHeight: 18, fontWeight: '700', letterSpacing: 1.6, textTransform: 'uppercase', color: Skin.grey, marginTop: 10 },
  banner: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Skin.line,
    borderRadius: 11,
    backgroundColor: Skin.soft,
    fontSize: 13,
    lineHeight: 20,
    color: Skin.ink,
  },
  early: { fontSize: 12, lineHeight: 18, letterSpacing: 0.3, color: Skin.ink },
  fill: { flex: 1 },
  content: { paddingTop: 14, paddingHorizontal: 12, gap: Spacing.md, paddingBottom: 20 },
  follow: { borderWidth: 1, borderColor: Skin.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  followText: { color: Skin.ink, fontWeight: '700', fontSize: 14 },
  older: { borderWidth: 1, borderColor: Skin.line, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  composer: { borderTopWidth: 1, borderTopColor: Skin.page, paddingHorizontal: 10, paddingTop: 8 },
  note: { textAlign: 'center', fontSize: 10, lineHeight: 15, color: Skin.grey, marginTop: 6 },
  build: { opacity: 0.7 },
});
