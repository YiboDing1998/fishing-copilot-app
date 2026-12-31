import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Star } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { SendButton } from '@/components/ui/send-button';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { currentLanguage } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import type { Conversation, Job } from '@/services/api/plan-types';
import { fisheryKey, watchesApi, type Watch } from '@/services/api/watches';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Block, Radius, Spacing, Typography, useTheme } from '@/theme';
import { dayLabel } from '@/utils/dates';
import { arrangeConversation, type Arranged } from './arrange';
import { AnswerView, AssistantBlock, ClarifyCard, FeedbackBar, ProgressView, UserBubble } from './components/JobViews';
import { PlanDashboard } from './components/PlanDashboard';
import { VerdictCard } from './components/VerdictCard';
import { useJobPolling } from './useJobPolling';

type SendOptions = { plan?: boolean; anyway?: boolean };

/** One spot (#/c/<conversation> on the web): the latest plan's verdict and tabs, earlier plans, then questions. */
export function SpotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const chosen = useResearchPrefs((s) => s.chosen);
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
  // Set before a request leaves and read in the same tap: state would still show the last render to a second tap.
  const sending = useRef(false);
  const acting = useRef(false);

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

  const { job: live, started } = useJobPolling(runningId, () => {
    setRunningId(null);
    void load();
  });

  // To the end when a question goes out and when its progress first shows, not on every poll: the angler can scroll
  // up and read the plan while the answer is being worked on.
  const working = !!live;
  useEffect(() => {
    if (pending || working) setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [pending, working]);

  /** Sends a question; false when it did not reach the server. */
  const send = useCallback(
    async (text: string, opts?: SendOptions) => {
      const message = text.trim();
      if (!message || runningId || !id || sending.current) return false;
      sending.current = true;
      setPending(message);
      setSendError(null);
      try {
        const { sources, social } = chosen();
        const res = await plansApi.start({
          message,
          conversationId: id,
          sources,
          social,
          forcePlan: opts?.plan,
          planAnyway: opts?.anyway,
          language: currentLanguage(),
        });
        setRunningId(res.job_id);
        return true;
      } catch (err) {
        setPending(null);
        setSendError((err as Error).message);
        return false;
      } finally {
        sending.current = false;
      }
    },
    [chosen, id, runningId],
  );

  // The composer empties at once and gets its words back if the question did not go out (unless more was typed since).
  const sendDraft = async () => {
    // A second tap while the first is on its way: nothing, or it would put the question it finds back in the composer.
    if (sending.current) return;
    const typed = draft;
    setDraft('');
    if (!(await send(typed))) setDraft((now) => now || typed);
  };

  const update = useCallback(
    async (date: string) => {
      const latest = arranged?.latest;
      if (!latest || acting.current) return;
      acting.current = true;
      try {
        // An update re-reads only the community sources still ticked; other sources are not searched again.
        await plansApi.refresh(latest.id, date, chosen(), currentLanguage());
        await load();
      } catch (err) {
        setSendError((err as Error).message);
      } finally {
        acting.current = false;
      }
    },
    [arranged, chosen, load],
  );

  const toggleFollow = async () => {
    const latest = arranged?.latest;
    if (!latest || acting.current) return;
    acting.current = true;
    try {
      if (following) await watchesApi.unfollow(following.id);
      else await watchesApi.follow(latest.id);
      await load();
    } catch (err) {
      setSendError((err as Error).message);
    } finally {
      acting.current = false;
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

  const latest = arranged.latest;
  const trip = latest?.state.trip ?? {};
  const rec = latest?.state.recommendation ?? {};
  const primary = latest?.state.candidates?.find((c) => c.id === rec.primary_id);
  const canFollow = latest?.status === 'done' && !!trip.species && (rec.kind === 'fishing' || rec.kind === 'scouting');
  const renderJob = (job: Job) => {
    if (job.status === 'clarify') return <ClarifyCard job={job} onSend={send} />;
    if (job.status === 'answered') return <AnswerView job={job} onSend={send} />;
    if (job.status === 'failed' && !job.state.candidates?.length)
      return (
        <AssistantBlock>
          <AppText tone="bad">{t('chat.failed', { error: job.error || '?' })}</AppText>
        </AssistantBlock>
      );
    return (
      <AssistantBlock>
        {job.status === 'stopped' ? <AppText tone="warn">{t('chat.stopped')}</AppText> : null}
        <PlanDashboard state={job.state} jobId={job.id} onSend={send} />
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
              style={[styles.follow, { backgroundColor: following ? Block.lime : colors.surface }]}
            >
              <Star size={17} color={following ? Block.ink : colors.text} fill={following ? Block.ink : 'transparent'} />
              <AppText variant="body" style={{ color: following ? Block.ink : colors.text }}>
                {t(following ? 'spot.following' : 'spot.follow')}
              </AppText>
            </Pressable>
          ) : undefined
        }
      />
      <KeyboardChatScrollView ref={scroll} offset={insets.bottom} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {latest ? (
          <>
            <VerdictCard job={latest} onUpdate={latest.status === 'done' ? update : undefined} />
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

        {arranged.thread.length && latest ? <AppText variant="h2">{t('spot.questions')}</AppText> : null}
        {arranged.thread.map((item) =>
          item.kind === 'user' ? (
            <UserBubble key={item.key} text={item.text} />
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

      {/* Moves with the keyboard; its safe-area padding goes under the keyboard. */}
      <KeyboardStickyView offset={{ opened: insets.bottom }} style={[styles.composer, { paddingBottom: insets.bottom + Spacing.sm, backgroundColor: colors.background }]}>
        {arranged.nextQuestions.length && !runningId ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggest}>
            {arranged.nextQuestions.map((q) => (
              <Chip key={q} label={q} onPress={() => void send(q)} />
            ))}
          </ScrollView>
        ) : null}
        <View style={[styles.inputRow, { backgroundColor: colors.surface, borderColor: colors.text }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={arranged.nextQuestions[0] ? `${t('spot.eg')} ${arranged.nextQuestions[0]}` : t('spot.ask')}
            placeholderTextColor={colors.muted}
            multiline
            style={[Typography.bodyRegular, styles.input, { color: colors.text }]}
          />
          <SendButton onPress={() => void sendDraft()} disabled={!draft.trim() || !!runningId} />
        </View>
        <AppText variant="tiny" tone="secondary" style={styles.note}>
          {t('chat.disclaimer')}
        </AppText>
      </KeyboardStickyView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: Spacing.md, gap: Spacing.md, paddingBottom: Spacing.xl },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: Radius.md, paddingHorizontal: 12, height: 42 },
  older: { gap: Spacing.sm },
  olderBody: { marginTop: Spacing.sm },
  composer: { paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, gap: Spacing.sm },
  suggest: { gap: Spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', borderWidth: 2.5, borderRadius: 22, padding: 5, gap: 6 },
  input: { flex: 1, minWidth: 0, maxHeight: 120, paddingHorizontal: 10, paddingVertical: 10 },
  note: { textAlign: 'center' },
});
