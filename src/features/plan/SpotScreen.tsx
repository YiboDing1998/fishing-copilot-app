import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { dialog } from '@/components/ui/dialog';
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
import { Backdrop, Skin, Spacing, useTheme, round } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { arrangeConversation, type Arranged } from './arrange';
import { AnswerView, AssistantBlock, ClarifyCard, FeedbackBar, FoundReports, ProgressView, UserBubble } from './components/JobViews';
import { PlanDashboard } from './components/PlanDashboard';
import { PlanHeader } from './components/PlanHeader';
import { Composer, useComposer } from '../echo/Composer';
import type { Picture } from '../echo/usePictures';
import { Fold } from './components/bits';
import { RetryPanel } from './components/RetryPanel';
import { VerdictCard } from './components/VerdictCard';
import { usePlanInLanguage, usePlanTextRetry } from './plan-text';
import { useJobPolling } from './useJobPolling';
import { plansOf } from '../log/outing';

type SendOptions = { plan?: boolean; anyway?: boolean; from?: string };

/** Over a plan the server could not translate all of: its notice and its Retry. The plan under it shows what is translated. */
function TranslationRetry({ job }: { job: Job }) {
  const { problem, retry } = usePlanTextRetry(job);
  return problem ? <RetryPanel problem={problem} onRetry={retry} /> : null;
}

/** A plan inside the chat: an earlier one, or one still being made. */
function PlanInLanguage({ job, onSend }: { job: Job; onSend: (text: string) => void }) {
  const { state } = usePlanInLanguage(job);
  return (
    <>
      <TranslationRetry job={job} />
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
  const { id, update: suggested, plan_job_id } = useLocalSearchParams<{ id: string; update?: string; plan_job_id?: string }>();
  const [linked, setLinked] = useState(plan_job_id || undefined);
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [arranged, setArranged] = useState<(Arranged & { historical: boolean }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [following, setFollowing] = useState<Watch | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [updateId, setUpdateId] = useState<string | null>(null); // the running job, when it updates the plan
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
      const historical = !!linked && next.latest?.id !== linked;
      if (linked) {
        const [chosen] = plansOf(data.conversation, data.jobs, { plan_job_id: linked });
        if (!chosen || data.conversation.id !== id) {
          setConversation(null);
          setArranged(null);
          return setError(translate('echo.tripUnavailable'));
        }
        if (historical) {
          if (next.latest) next.older.unshift(next.latest);
          next.older = next.older.filter((job) => job.id !== linked);
          next.latest = chosen;
          next.nextQuestions = chosen.state.recommendation?.next_questions ?? [];
        }
      }
      setConversation(data.conversation);
      setArranged({ ...next, historical });
      setRunningId(next.running);
      setUpdateId(next.running && data.jobs[next.running]?.state.refresh ? next.running : null);
      setSent(pictures);
      setPending(null);
      setError(null);
      const trip = next.latest?.state.trip;
      setFollowing(trip ? (watches.find((w) => w.conversation_id === id && w.fishery === fisheryKey(trip)) ?? null) : null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id, linked]);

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

  // An update shows its progress above the plan, a question its answer at the end: the page goes there once, when it
  // starts. After that a poll (every 1.5 s) only keeps a page already at its end there: it never takes an angler who
  // scrolled up back down.
  const updating = !!runningId && (updateId === runningId || !!live?.state.refresh);
  const liveId = live?.id;
  const atEnd = useRef(false);
  const lastY = useRef(0);
  const onScroll = ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (contentSize.height - layoutMeasurement.height - contentOffset.y < 40) atEnd.current = true;
    else if (contentOffset.y < lastY.current) atEnd.current = false;
    lastY.current = contentOffset.y;
  };
  const toTop = () => scroll.current?.scrollTo({ y: 0, animated: true });
  useEffect(() => {
    if (!updating) return;
    atEnd.current = false;
    const timer = setTimeout(toTop, 50);
    return () => clearTimeout(timer);
  }, [updating]);
  useEffect(() => {
    if (updating || (!pending && !liveId)) return;
    atEnd.current = true;
    const timer = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [updating, pending, liveId]);
  useEffect(() => {
    if (!live || updating) return;
    const timer = setTimeout(() => atEnd.current && scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [live, updating]);

  // With pictures Echo answers, looking at this plan; the plan itself does not change. They cannot start a plan.
  const ask = async (text: string, withPictures: Picture[] = [], opts?: SendOptions) => {
    const message = text.trim();
    if ((!message && !withPictures.length) || runningId || !id) return;
    const ordinaryText = !opts?.plan && !withPictures.length;
    if (arranged?.historical && !ordinaryText) {
      // The server can scope text questions to a saved version. Never silently send a picture to a different plan.
      return dialog(translate('spot.savedPlan'), translate('spot.switchFirst'), [
        { text: translate('spot.openCurrent'), onPress: () => setLinked(undefined) },
        { text: translate('common.cancel'), style: 'cancel' },
      ]);
    }
    composer.clear();
    setPending({ text: message, pictures: withPictures.map((p) => p.uri) });
    setSendError(null);
    try {
      const res = await plansApi.start({
        message,
        conversationId: id,
        contextPlanJobId: ordinaryText ? linked : undefined,
        forcePlan: opts?.plan,
        planAnyway: opts?.anyway,
        fromJob: opts?.from,
        pictures: withPictures.length ? withPictures.map((p) => p.id ?? '') : undefined,
        language: currentLanguage(),
      });
      if (opts?.plan && linked) setLinked(undefined);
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
    async (date: string, tabs: PlanTab[]) => {
      if (!latest) return;
      try {
        await plansApi.refresh(latest.id, date, currentLanguage(), tabs);
        if (linked) setLinked(undefined); // the refresh creates a newer version in this conversation
        else await load();
      } catch (err) {
        showError(err); // the button may be far above the line where a failed message shows
      }
    },
    [latest, linked, load],
  );

  // A step the server gave up on is tried again in its own job (plansApi.retry): the page then follows that job as a
  // question just sent. A refusal goes back to the button that was tapped.
  const again = async (job: Job) => {
    try {
      await plansApi.retry(job.id, job.state.retry?.token ?? '');
    } finally {
      await load(); // refused or not, the page shows the conversation as the server has it now
    }
    setRunningId(job.id);
  };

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
      <Backdrop style={[styles.fill]}>
        <NavHeader title="" />
        <ErrorView message={error} onRetry={load} />
      </Backdrop>
    );
  if (!arranged || !conversation)
    return (
      <Backdrop style={[styles.fill]}>
        <NavHeader title="" />
        <LoadingView />
      </Backdrop>
    );

  const trip = latest?.state.trip ?? {};
  const rec = latest?.state.recommendation ?? {};
  const primary = latest?.state.candidates?.find((c) => c.id === rec.primary_id);
  // A plan with no spot open today can be followed too (owner 12/9): Echo keeps an eye on it until it is fishable.
  const canFollow = latest?.status === 'done' && !!trip.species && (rec.kind === 'fishing' || rec.kind === 'scouting' || rec.kind === 'none');
  const renderJob = (job: Job, at?: number, picked?: string) => {
    if (job.status === 'clarify') return <ClarifyCard job={job} onSend={send} at={at} picked={picked} />;
    if (job.status === 'answered') return <AnswerView job={job} onSend={send} at={at} />;
    const problem = job.state.retry;
    if (job.status === 'failed' && !job.state.candidates?.length)
      return (
        <AssistantBlock at={at}>
          {problem ? (
            <RetryPanel problem={problem} done={job.state.echo?.done} onRetry={() => again(job)} />
          ) : (
            <AppText tone="bad">{t('chat.failed', { error: serverText(job.error) || '?' })}</AppText>
          )}
        </AssistantBlock>
      );
    return (
      <AssistantBlock at={at}>
        {job.status === 'stopped' ? (
          <AppText tone="warn">{serverText('Research was stopped. Findings saved so far are shown. Send “continue” to resume.')}</AppText>
        ) : null}
        {problem ? (
          <RetryPanel problem={problem} onRetry={() => again(job)} />
        ) : job.status === 'failed' ? (
          <AppText tone="bad">{`${serverText('Research hit an error; findings saved so far are shown.')} ${serverText(job.error)}`}</AppText>
        ) : null}
        <PlanInLanguage job={job} onSend={send} />
        <FeedbackBar job={job} />
      </AssistantBlock>
    );
  };

  return (
    <Backdrop style={[styles.fill]}>
      <NavHeader
        title={primary?.name || trip.waterbody || trip.location || conversation.title}
        subtitle={[primary ? trip.waterbody || trip.location : '', trip.species].filter(Boolean).join(' · ')}
        right={
          canFollow ? (
            <Pressable
              onPress={toggleFollow}
              accessibilityRole="button"
              accessibilityState={{ selected: !!following }}
              style={[styles.follow, following && { backgroundColor: Skin.main }]}
            >
              <AppText style={[styles.followText, following && { color: Skin.onMain }]}>{t(following ? 'spot.following' : 'spot.follow')}</AppText>
            </Pressable>
          ) : undefined
        }
      />
      <KeyboardChatScrollView
        ref={scroll}
        offset={insets.bottom}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        {live?.state.refresh ? <ProgressView job={live} started={started} /> : null}
        {latest?.state.auto_update ? <AppText style={styles.banner}>{updateLine(latest)}</AppText> : null}
        {latest ? (
          <>
            {/* The plan's last step failed (what was found is under it), or its translation has a part missing */}
            {latest.state.retry ? <RetryPanel problem={latest.state.retry} onRetry={() => again(latest)} /> : null}
            {arranged.latest ? <TranslationRetry job={arranged.latest} /> : null}
            <VerdictCard
              key={suggested}
              job={latest}
              suggested={suggested}
              onUpdate={latest.status === 'done' ? update : undefined}
              running={!!runningId}
              updating={updating}
            />
            <PlanDashboard state={latest.state} jobId={latest.id} onSend={send} />
            {['done', 'stopped', 'failed'].includes(latest.status) ? <FeedbackBar job={latest} /> : null}
          </>
        ) : null}

        {arranged.older.length ? (
          <View style={styles.older}>
            <Fold first title={`${arranged.historical ? t('spot.otherPlans') : serverText('Earlier plans')} (${arranged.older.length})`}>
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
        {/* The update's request is the last line here, its progress at the top of the page: say so. */}
        {updating ? (
          <Pressable onPress={toTop} accessibilityRole="button" style={styles.updating}>
            <AppText style={styles.updatingText}>{t('spot.updating')}</AppText>
          </Pressable>
        ) : null}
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
      <KeyboardStickyView offset={{ opened: insets.bottom }} style={[styles.composer, { paddingBottom: insets.bottom + 8, backgroundColor: Skin.dock }]}>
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
    </Backdrop>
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
    borderRadius: round(11),
    backgroundColor: Skin.soft,
    fontSize: 13,
    lineHeight: 20,
    color: Skin.ink,
  },
  updating: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14, borderRadius: round(14), backgroundColor: Skin.soft },
  updatingText: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: Skin.ink },
  early: { fontSize: 12, lineHeight: 18, letterSpacing: 0.3, color: Skin.ink },
  fill: { flex: 1 },
  content: { paddingTop: 14, paddingHorizontal: 12, gap: Spacing.md, paddingBottom: 20 },
  follow: { borderWidth: 1, borderColor: Skin.ink, borderRadius: round(14), paddingHorizontal: 14, paddingVertical: 9 },
  followText: { color: Skin.ink, fontWeight: '700', fontSize: 14 },
  older: { borderWidth: 1, borderColor: Skin.line, borderRadius: round(12), paddingVertical: 10, paddingHorizontal: 14 },
  composer: { borderTopWidth: 1, borderTopColor: 'transparent', paddingHorizontal: 10, paddingTop: 8 },
  note: { textAlign: 'center', fontSize: 10, lineHeight: 15, color: Skin.grey, marginTop: 6 },
  build: { opacity: 0.7 },
});
