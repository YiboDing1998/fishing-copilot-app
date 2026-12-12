import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ArrowUp, Menu, Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { currentLanguage } from '@/i18n';
import { echoApi, type EchoState, type Reminder } from '@/services/api/echo';
import type { Job, Message } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';
import { watchesApi, type TodayData } from '@/services/api/watches';
import { prefs } from '@/storage';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Radius, Spacing, Typography, useTheme } from '@/theme';
import { openLink } from '../plan/Markdown';
import { AnswerView, AssistantBlock, ClarifyCard, ProgressView, UserBubble } from '../plan/components/JobViews';
import { useJobPolling } from '../plan/useJobPolling';
import { DigestView, EchoCard, EchoSaid, PendingCard, PHASE_COLOR, ReminderCard } from './EchoCards';
import { EchoAvatar } from './EchoAvatar';
import { HeroArt } from './HeroArt';
import { INTRO_SEEN, RemindersIntro, sendLocation } from './RemindersIntro';

type Loaded = { echo: EchoState; today: TodayData; reminders: Reminder[]; messages: Message[]; jobs: Record<string, Job> };
type Row = { at: number; key: string; node: React.ReactNode };

/**
 * Echo, the app's agent and home: the followed spots as chips, then one thread of what Echo did (daily briefings,
 * reminders, answers, actions waiting for an OK) and the user's questions, with the composer at the bottom.
 * Plans open as their own pages (a plan Echo offers starts its own conversation).
 */
export function EchoScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const chosen = useResearchPrefs((s) => s.chosen);
  const scroll = useRef<ScrollViewInstance>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  const [intro, setIntro] = useState(false);
  const load = useCallback(async () => {
    try {
      const [echo, today, reminders] = await Promise.all([echoApi.state(), watchesApi.today(), echoApi.reminders().catch(() => [] as Reminder[])]);
      const conv = await plansApi.get(echo.conversation_id);
      setData({ echo, today, reminders, messages: conv.conversation.messages, jobs: conv.jobs });
      // First run on this device or account: the reminders guide; later, the rough location once a day.
      echoApi.reminderPrefs().then(
        (r) => {
          if (!r.onboarded || !prefs.get(INTRO_SEEN)) setIntro(true);
          else if (Date.now() / 1000 - (r.location?.at ?? 0) > 86400) sendLocation().catch(() => undefined);
        },
        () => undefined,
      );
      setPending(null);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const { job: live, started } = useJobPolling(runningId, () => {
    setRunningId(null);
    void load();
  });
  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: !!data }), 80);
    return () => clearTimeout(id);
  }, [data, pending, live]);

  const ask = async (text: string) => {
    const message = text.trim();
    if (!message || runningId || !data) return;
    setDraft('');
    setPending(message);
    setSendError(null);
    try {
      const { sources, social } = chosen();
      const res = await plansApi.start({ message, conversationId: data.echo.conversation_id, sources, social, language: currentLanguage() });
      setRunningId(res.job_id);
    } catch (err) {
      setPending(null);
      setSendError((err as Error).message);
    }
  };

  // A plan Echo offers starts its own conversation and opens as its own page.
  const startPlan = async (text: string, fromJob: string, anyway?: boolean) => {
    try {
      const { sources, social } = chosen();
      const res = await plansApi.start({ message: text, sources, social, forcePlan: true, planAnyway: anyway, fromJob, language: currentLanguage() });
      router.push({ pathname: '/spot/[id]', params: { id: res.conversation_id } });
    } catch (err) {
      setSendError((err as Error).message);
    }
  };

  // After a trip: go over the day in the spot's own conversation, where the plan is.
  const lookBack = async (cid: string) => {
    try {
      const { sources, social } = chosen();
      await plansApi.start({ message: t('echo.lookBackAsk'), conversationId: cid, sources, social, language: currentLanguage() });
    } catch {
      // The spot page shows the conversation either way.
    }
    router.push({ pathname: '/spot/[id]', params: { id: cid } });
  };

  const act = async (fn: () => Promise<unknown>) => {
    try {
      const res = (await fn()) as { link?: string } | undefined;
      if (res?.link) {
        const m = res.link.match(/#\/c\/([^/?#]+)/);
        if (m) router.push({ pathname: '/spot/[id]', params: { id: m[1] } });
      }
    } catch (err) {
      setSendError((err as Error).message);
    }
    void load();
  };

  if (!data)
    return (
      <View style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        {error ? <ErrorView message={error} onRetry={load} /> : <LoadingView />}
      </View>
    );

  const { echo, today } = data;
  const rows: Row[] = [];
  data.messages.forEach((m, i) => {
    const job = m.job_id ? data.jobs[m.job_id] : undefined;
    const key = `m${i}`;
    if (m.role === 'user') rows.push({ at: m.created, key, node: <UserBubble text={m.content} /> });
    else if (job?.status === 'digest')
      rows.push({
        at: m.created,
        key,
        node: (
          <EchoSaid at={m.created}>
            <DigestView job={job} />
          </EchoSaid>
        ),
      });
    else if (job?.status === 'clarify') rows.push({ at: m.created, key, node: <ClarifyCard job={job} onSend={ask} /> });
    else if (job?.status === 'answered')
      rows.push({
        at: m.created,
        key,
        node: <AnswerView job={job} label="Echo" onSend={(text, o) => (o?.plan ? startPlan(text, job.id, o.anyway) : ask(text))} />,
      });
    else if (job?.status === 'failed')
      rows.push({
        at: m.created,
        key,
        node: (
          <AssistantBlock label="Echo">
            <AppText tone="bad">{t('chat.failed', { error: job.error || '?' })}</AppText>
          </AssistantBlock>
        ),
      });
  });
  data.reminders
    .filter((r) => !/^digest:/.test(r.key ?? ''))
    .forEach((r) =>
      rows.push({
        at: r.created,
        key: `r${r.id}`,
        node: (
          <EchoSaid at={r.created}>
            <ReminderCard item={r} onDone={() => void act(() => echoApi.dismissReminder(r.id))} onLookBack={lookBack} onOpenLink={openLink} />
          </EchoSaid>
        ),
      }),
    );
  rows.sort((a, b) => a.at - b.at);
  const urgent = today.notices.reduce((n, x) => n + x.count, 0);
  const hints = echo.tracking.length ? [t('echo.ask1'), t('echo.ask2'), t('echo.ask3')] : [t('echo.askNew1'), t('echo.askNew2')];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.fill, { backgroundColor: colors.background }]}>
      <RemindersIntro visible={intro} onDone={() => setIntro(false)} />
      <View style={[styles.top, { paddingTop: insets.top + 6, borderBottomColor: colors.divider }]}>
        <Pressable onPress={() => router.push('/history')} accessibilityRole="button" accessibilityLabel={t('history.title')} hitSlop={8} style={styles.icon}>
          <Menu size={22} color={colors.text} />
        </Pressable>
        <View style={styles.who}>
          <EchoAvatar size={30} />
          <View>
            <AppText variant="h3">Echo</AppText>
            {!echo.tracking.length ? (
              <AppText variant="tiny" tone="secondary">
                {t('echo.subtitle')}
              </AppText>
            ) : null}
          </View>
        </View>
        <Pressable onPress={() => router.push('/new')} accessibilityRole="button" style={[styles.newPlan, { backgroundColor: colors.accent }]}>
          <Plus size={16} color={colors.onAccent} strokeWidth={2.6} />
          <AppText variant="caption" tone="onAccent">
            {t('echo.newPlan')}
          </AppText>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stripBox} contentContainerStyle={styles.strip}>
        {echo.tracking.map((s) => (
          <Pressable
            key={s.id}
            onPress={() => router.push({ pathname: '/spot/[id]', params: { id: s.conversation_id } })}
            accessibilityRole="button"
            accessibilityLabel={`${s.water} · ${s.species}`}
            style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={[styles.dot, { backgroundColor: PHASE_COLOR[s.phase] ?? PHASE_COLOR.unknown }]} />
            <AppText variant="caption">{s.water}</AppText>
            {s.trip_date ? (
              <AppText variant="tiny" tone="secondary">
                {s.trip_date.slice(5).replace('-', '/')}
              </AppText>
            ) : null}
          </Pressable>
        ))}
        <Pressable
          onPress={() => router.push('/following')}
          accessibilityRole="button"
          style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <AppText variant="caption" tone="accent">
            {echo.tracking.length ? t('echo.manage') : t('following.title')} ›
          </AppText>
        </Pressable>
      </ScrollView>

      <ScrollView ref={scroll} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
        <EchoSaid>
          <AppText>{echo.tracking.length ? t('echo.hello') : t('echo.helloNew')}</AppText>
        </EchoSaid>
        {!echo.tracking.length ? (
          <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <HeroArt />
            <AppText variant="h3" style={styles.center}>
              {t('echo.emptyTitle')}
            </AppText>
            <AppText tone="secondary" style={styles.center}>
              {t('echo.emptyText')}
            </AppText>
            <Button label={t('echo.newPlan')} onPress={() => router.push('/new')} />
          </View>
        ) : null}
        {rows.map((r) => (
          <View key={r.key}>{r.node}</View>
        ))}
        {urgent ? (
          <EchoSaid>
            <EchoCard title={t('echo.urgent', { count: urgent })} text={today.notices.map((n) => n.water).join(' · ')}>
              <Button small variant="secondary" label={`${t('echo.seeRules')} ›`} onPress={() => router.push('/following')} />
            </EchoCard>
          </EchoSaid>
        ) : null}
        {echo.pending.map((p) => (
          <EchoSaid key={p.id} at={p.at}>
            <PendingCard
              action={p}
              onApprove={() => void act(() => echoApi.approve(p.id, currentLanguage()))}
              onDismiss={() => void act(() => echoApi.dismiss(p.id))}
            />
          </EchoSaid>
        ))}
        {pending ? <UserBubble text={pending} /> : null}
        {live ? <ProgressView job={live} started={started} /> : null}
        {sendError ? <AppText tone="bad">{t(sendError, { defaultValue: sendError })}</AppText> : null}
      </ScrollView>

      <View style={[styles.dock, { borderTopColor: colors.divider, paddingBottom: Spacing.sm }]}>
        {!runningId ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hints}>
            {hints.map((q) => (
              <Chip key={q} label={q} onPress={() => void ask(q)} />
            ))}
          </ScrollView>
        ) : null}
        <View style={[styles.inputRow, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          <Pressable onPress={() => router.push('/new')} accessibilityRole="button" accessibilityLabel={t('echo.newPlan')} style={styles.plus}>
            <Plus size={20} color={colors.text} />
          </Pressable>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('echo.askPh')}
            placeholderTextColor={colors.muted}
            multiline
            style={[Typography.bodyRegular, styles.input, { color: colors.text }]}
          />
          <Pressable
            onPress={() => void ask(draft)}
            disabled={!draft.trim() || !!runningId}
            accessibilityRole="button"
            accessibilityLabel={t('common.send')}
            style={[styles.send, { backgroundColor: colors.accent, opacity: !draft.trim() || runningId ? 0.4 : 1 }]}
          >
            <ArrowUp size={18} color={colors.onAccent} />
          </Pressable>
        </View>
      </View>
      <View style={{ height: 84 + insets.bottom }} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  newPlan: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 7 },
  stripBox: { flexGrow: 0 },
  strip: { gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  thread: { padding: Spacing.md, gap: Spacing.md },
  hero: { alignItems: 'center', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth },
  center: { textAlign: 'center' },
  dock: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, gap: Spacing.sm },
  hints: { gap: Spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', borderWidth: 1, borderRadius: Radius.lg, padding: 6, gap: 6 },
  plus: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 120, paddingHorizontal: 4, paddingVertical: 8 },
  send: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
