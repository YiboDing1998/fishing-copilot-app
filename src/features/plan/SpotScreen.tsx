import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import Constants from 'expo-constants';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { currentLanguage } from '@/i18n';
import { serverText } from '@/i18n/server-text';
import { plansApi } from '@/services/api/plans';
import type { Conversation, Job, PlanTab } from '@/services/api/plan-types';
import { fisheryKey, watchesApi, type Watch } from '@/services/api/watches';
import { Spacing, useTheme } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { arrangeConversation, type Arranged } from './arrange';
import { AnswerView, AssistantBlock, ClarifyCard, FeedbackBar, ProgressView, UserBubble } from './components/JobViews';
import { PlanDashboard } from './components/PlanDashboard';
import { VerdictCard } from './components/VerdictCard';
import { usePlanInLanguage } from './plan-text';
import { useJobPolling } from './useJobPolling';

type SendOptions = { plan?: boolean; anyway?: boolean; from?: string };

function PlanInLanguage({ job, onSend }: { job: Job; onSend: (text: string) => void }) {
  return <PlanDashboard state={usePlanInLanguage(job).state} jobId={job.id} onSend={onSend} />;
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
  const [pending, setPending] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [openOlder, setOpenOlder] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [data, watches] = await Promise.all([plansApi.get(id), watchesApi.list().catch(() => [] as Watch[])]);
      const next = arrangeConversation(data.conversation.messages, data.jobs);
      setConversation(data.conversation);
      setArranged(next);
      setRunningId(next.running);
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

  const send = useCallback(
    async (text: string, opts?: SendOptions) => {
      const message = text.trim();
      if (!message || runningId || !id) return;
      setDraft('');
      setPending(message);
      setSendError(null);
      try {
        const res = await plansApi.start({
          message,
          conversationId: id,
          forcePlan: opts?.plan,
          planAnyway: opts?.anyway,
          fromJob: opts?.from,
          language: currentLanguage(),
        });
        setRunningId(res.job_id);
      } catch (err) {
        setPending(null);
        setDraft(message);
        if (needsAccount(err)) showError(err);
        else setSendError((err as Error).message);
      }
    },
    [id, runningId],
  );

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
  const renderJob = (job: Job) => {
    if (job.status === 'clarify') return <ClarifyCard job={job} onSend={send} />;
    if (job.status === 'answered') return <AnswerView job={job} onSend={send} />;
    if (job.status === 'failed' && !job.state.candidates?.length)
      return (
        <AssistantBlock>
          <AppText tone="bad">{t('chat.failed', { error: serverText(job.error) || '?' })}</AppText>
        </AssistantBlock>
      );
    return (
      <AssistantBlock>
        {job.status === 'stopped' ? <AppText tone="warn">{t('chat.stopped')}</AppText> : null}
        <PlanInLanguage job={job} onSend={send} />
        <FeedbackBar job={job} plan />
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
              style={[styles.follow, following && { backgroundColor: '#253A30' }]}
            >
              <AppText style={styles.followText}>{t(following ? 'spot.following' : 'spot.follow')}</AppText>
            </Pressable>
          ) : undefined
        }
      />
      <KeyboardChatScrollView ref={scroll} offset={insets.bottom} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {latest ? (
          <>
            <VerdictCard key={suggested} job={latest} suggested={suggested} onUpdate={latest.status === 'done' ? update : undefined} />
            <PlanDashboard state={latest.state} jobId={latest.id} onSend={send} />
            {['done', 'stopped', 'failed'].includes(latest.status) ? <FeedbackBar job={latest} plan /> : null}
          </>
        ) : null}

        {arranged.older.length ? (
          <View style={styles.older}>
            <AppText variant="h3">{t('spot.earlier', { count: arranged.older.length })}</AppText>
            {arranged.older.map((job) => (
              <View key={job.id}>
                <Chip
                  label={job.state.trip?.date ? t('spot.planFor', { date: dayLabel(job.state.trip.date) }) : t('spot.plan')}
                  selected={openOlder === job.id}
                  onPress={() => setOpenOlder((o) => (o === job.id ? null : job.id))}
                />
                {openOlder === job.id ? <View style={styles.olderBody}>{renderJob(job)}</View> : null}
              </View>
            ))}
          </View>
        ) : null}

        {/* shell.css .spot-thread: a line between the plan and the chat under it */}
        {arranged.thread.length || pending || live ? <View style={[styles.threadLine, { backgroundColor: colors.border }]} /> : null}
        {arranged.thread.length && latest ? <AppText variant="h2">{t('spot.questions')}</AppText> : null}
        {arranged.thread.map((item) =>
          item.kind === 'user' ? (
            <UserBubble key={item.key} text={item.text} at={item.at} />
          ) : item.kind === 'job' ? (
            <View key={item.key}>{renderJob(item.job)}</View>
          ) : (
            <AssistantBlock key={item.key}>
              <AppText>{item.text}</AppText>
            </AssistantBlock>
          ),
        )}
        {pending ? <UserBubble text={pending} /> : null}
        {live ? <ProgressView job={live} started={started} /> : null}
        {sendError ? <AppText tone="bad">{t(sendError, { defaultValue: sendError })}</AppText> : null}
      </KeyboardChatScrollView>

      {/* The composer (spot page): questions to ask, the box with Send, the AI note. Moves with the keyboard. */}
      <KeyboardStickyView
        offset={{ opened: insets.bottom }}
        style={[styles.composer, { paddingBottom: insets.bottom + 8, backgroundColor: colors.background }]}
      >
        {arranged.nextQuestions.length && !runningId ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggest} keyboardShouldPersistTaps="handled">
            {arranged.nextQuestions.map((q) => (
              <Pressable key={q} onPress={() => send(q)} style={styles.chip}>
                <AppText numberOfLines={1} style={styles.chipText}>
                  {q}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.form}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={arranged.nextQuestions[0] ? `${t('spot.eg')} ${arranged.nextQuestions[0]}` : t('spot.ask')}
            placeholderTextColor="#7F948D"
            multiline
            style={[styles.input, { color: colors.text }]}
          />
          <Pressable
            onPress={() => send(draft)}
            disabled={!draft.trim() || !!runningId}
            accessibilityRole="button"
            style={[styles.send, { opacity: runningId ? 0.4 : 1 }]}
          >
            <AppText style={styles.sendText}>{t('spot.send')}</AppText>
          </Pressable>
        </View>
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
  fill: { flex: 1 },
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  follow: { borderWidth: 1, borderColor: '#66864E', borderRadius: 9, paddingHorizontal: 14, paddingVertical: 9 },
  followText: { color: '#B5EA79', fontWeight: '700', fontSize: 14 },
  older: { gap: Spacing.sm },
  olderBody: { marginTop: Spacing.sm },
  composer: { borderTopWidth: 1, borderTopColor: '#233935', paddingHorizontal: 10, paddingTop: 8 },
  suggest: { gap: 6, paddingBottom: 8 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderWidth: 1, borderColor: '#30473E', borderRadius: 99, maxWidth: 320 },
  chipText: { fontSize: 13 },
  form: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 6,
    borderWidth: 1,
    borderColor: '#365048',
    borderRadius: 14,
    backgroundColor: '#172624',
  },
  input: { flex: 1, minHeight: 44, maxHeight: 160, fontSize: 16, lineHeight: 22, paddingVertical: 9, paddingHorizontal: 8 },
  send: { backgroundColor: '#B5EA79', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16 },
  sendText: { color: '#183018', fontWeight: '700', fontSize: 15 },
  note: { textAlign: 'center', fontSize: 10, lineHeight: 15, color: '#71867F', marginTop: 6 },
  build: { opacity: 0.7 },
});
