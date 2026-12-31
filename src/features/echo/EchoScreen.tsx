import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ChevronRight, Plus } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { echoPicturesApi } from '@/services/api/echo-pictures';
import { Composer, useComposer } from './Composer';
import type { Picture } from './usePictures';
import { AppText } from '@/components/ui/app-text';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { currentLanguage } from '@/i18n';
import { serverText } from '@/i18n/server-text';
import { echoApi, type EchoState, type Reminder } from '@/services/api/echo';
import type { Job, Message } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';
import { watchesApi, type TodayData } from '@/services/api/watches';
import { prefs } from '@/storage';
import { Backdrop, Skin, Spacing, useTheme, round } from '@/theme';
import type { Outing } from '../log/outing';
import { openLink } from '../plan/Markdown';
import { AnswerView, ClarifyCard, InEcho, ProgressView, UserBubble } from '../plan/components/JobViews';
import { arrangeConversation } from '../plan/arrange';
import { RetryPanel } from '../plan/components/RetryPanel';
import { useJobPolling } from '../plan/useJobPolling';
import { DigestView, EcButton, EchoCard, EchoSaid, PendingCard, ReminderCard, TripChoices } from './EchoCards';
import { EchoAvatar } from './EchoAvatar';
import { HeroArt } from './HeroArt';
import { useOpeningQuestions } from './useOpeningQuestions';
import { INTRO_SEEN, RemindersIntro, sendLocation } from './RemindersIntro';

type Loaded = { echo: EchoState; today: TodayData; reminders: Reminder[]; messages: Message[]; jobs: Record<string, Job>; pictures: Record<string, string[]> };
type Row = { at: number; key: string; reminder?: string; node: React.ReactNode };

/**
 * Echo, the app's agent and home: one top bar (Plans drawer, Echo with the followed spots under it, New plan), one
 * thread of what Echo did (daily briefings, reminders, answers, actions waiting for an OK) and the user's questions,
 * ending with what to ask next, then the composer above the tab bar. It opens at its last message.
 * Plans open as their own pages (a plan Echo offers starts its own conversation).
 */
export function EchoScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const lift = tabSpace - Spacing.sm; // how far the composer sits above the keyboard's top when the keyboard is down
  const scroll = useRef<ScrollViewInstance>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ text: string; pictures: string[] } | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const acting = useRef(new Set<string>());
  const composer = useComposer(setSendError);

  // A tapped notification: the thread opens at its reminder's card (focus = the reminder's id) instead of the end,
  // until the user asks something or leaves Echo.
  const { focus, at } = useLocalSearchParams<{ focus?: string; at?: string }>();
  const cardY = useRef<Record<string, number>>({});
  const left = useRef<string | undefined>(undefined);
  const shown = useRef<Loaded | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  // The thread stays at its end while it grows, until the user scrolls up to read; then a button goes back down.
  const [placed, setPlaced] = useState(false); // hidden until it stands where it opens, so nobody sees it move there
  const [away, setAway] = useState(false);
  const atEnd = useRef(true);
  const lastY = useRef(0);
  const onScroll = ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const below = contentSize.height - layoutMeasurement.height - contentOffset.y;
    if (below < 40) atEnd.current = true;
    else if (contentOffset.y < lastY.current) atEnd.current = false;
    lastY.current = contentOffset.y;
    setAway(below > 160 && !atEnd.current);
  };
  const toEnd = (animated: boolean) => {
    atEnd.current = true;
    setAway(false);
    scroll.current?.scrollToEnd({ animated });
  };

  const [intro, setIntro] = useState<boolean | null>(null); // null: not known yet
  useOpeningQuestions(intro === false);
  const load = useCallback(async () => {
    try {
      const [echo, today, reminders] = await Promise.all([echoApi.state(), watchesApi.today(), echoApi.reminders().catch(() => [] as Reminder[])]);
      const [conv, pictures] = await Promise.all([plansApi.get(echo.conversation_id), echoPicturesApi.sent(echo.conversation_id).catch(() => ({}))]);
      setData({ echo, today, reminders, messages: conv.conversation.messages, jobs: conv.jobs, pictures });
      // First run on this device or account: the reminders guide; later, the rough location once a day.
      echoApi.reminderPrefs().then(
        (r) => {
          const guide = !r.onboarded || !prefs.get(INTRO_SEEN);
          setIntro(guide);
          if (!guide && Date.now() / 1000 - (r.location?.at ?? 0) > 86400) sendLocation().catch(() => undefined);
        },
        () => undefined,
      );
      setRunningId((id) => id ?? arrangeConversation(conv.conversation.messages, conv.jobs).running); // opened while an answer is on its way
      setPending(null);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        left.current = at;
      };
    }, [load, at]),
  );

  const { job: live, started } = useJobPolling(runningId, () => {
    setRunningId(null);
    void load();
  });
  useEffect(() => {
    if (!data) return;
    const onCard = !!focus && at !== left.current && data.reminders.some((r) => r.id === focus);
    if (onCard && shown.current === data) return;
    const id = setTimeout(
      () => {
        if (onCard) {
          shown.current = data;
          atEnd.current = false;
          scroll.current?.scrollTo({ y: Math.max(0, (cardY.current[focus] ?? 0) - 12), animated: false });
          setFlash(focus);
        } else if (atEnd.current) scroll.current?.scrollToEnd({ animated: false });
        setPlaced(true);
      },
      onCard ? 300 : 80, // the whole thread is laid out before a card in the middle of it has its place
    );
    return () => clearTimeout(id);
  }, [data, focus, at]);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(id);
  }, [flash]);

  const ask = async (text: string, withPictures: Picture[] = []) => {
    const message = text.trim();
    if ((!message && !withPictures.length) || runningId || pending || !data) return;
    left.current = at;
    composer.clear();
    toEnd(false);
    setPending({ text: message, pictures: withPictures.map((p) => p.uri) });
    setSendError(null);
    try {
      const res = await plansApi.start({
        message,
        conversationId: data.echo.conversation_id,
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

  // A plan Echo offers starts its own conversation and opens as its own page.
  const startPlan = async (text: string, fromJob?: string, anyway?: boolean) => {
    try {
      const res = await plansApi.start({ message: text, forcePlan: true, planAnyway: anyway, fromJob, language: currentLanguage() });
      router.push({ pathname: '/spot/[id]', params: { id: res.conversation_id } });
    } catch (err) {
      if (needsAccount(err)) showError(err);
      else setSendError((err as Error).message);
    }
  };

  // After a trip: go over the day in the spot's own conversation, where the plan is.
  const lookBack = async (cid: string, when: string, { water, date, plan_job_id }: Outing) => {
    const trip = [water, date].filter(Boolean).join(', '); // the conversation may hold other trips
    try {
      await plansApi.start({
        message: t('echo.lookBackAsk', { when: trip ? `${when} (${trip})` : when }),
        conversationId: cid,
        planJobId: plan_job_id,
        language: currentLanguage(),
      });
      router.push({ pathname: '/spot/[id]', params: { id: cid, plan_job_id } });
    } catch (err) {
      showError(err);
    }
  };

  const act = async (key: string, fn: () => Promise<{ link?: string }>) => {
    if (acting.current.has(key)) return;
    acting.current.add(key);
    setSendError(null);
    try {
      const res = await fn();
      if (res?.link) {
        const m = res.link.match(/#\/c\/([^/?#]+)/);
        if (m) router.push({ pathname: '/spot/[id]', params: { id: m[1] } });
      }
    } catch (err) {
      setSendError((err as Error).message);
    } finally {
      await load();
      acting.current.delete(key);
    }
  };

  // An answer the server gave up on is written again in its own job (plansApi.retry): Echo then follows that job as a
  // question just asked. A refusal goes back to the button that was tapped.
  const again = async (job: Job) => {
    try {
      await plansApi.retry(job.id, job.state.retry?.token ?? '');
    } finally {
      await load(); // refused or not, Echo shows the conversation as the server has it now
    }
    setRunningId(job.id);
  };

  if (!data)
    return <Backdrop style={[styles.fill, { paddingTop: insets.top }]}>{error ? <ErrorView message={error} onRetry={load} /> : <LoadingView />}</Backdrop>;

  const { echo, today } = data;
  const rows: Row[] = [];
  // "Was this helpful?" only under Echo's latest answer, not under every reply.
  const lastAnswer = data.messages.reduce<string | undefined>((id, m) => (m.job_id && data.jobs[m.job_id]?.status === 'answered' ? m.job_id : id), undefined);
  data.messages.forEach((m, i) => {
    const job = m.job_id ? data.jobs[m.job_id] : undefined;
    const key = `m${i}`;
    if (m.role === 'user') rows.push({ at: m.created, key, node: <UserBubble text={m.content} pictures={m.job_id ? data.pictures[m.job_id] : undefined} /> });
    else if (job?.status === 'digest')
      rows.push({
        at: m.created,
        key,
        node: (
          <EchoSaid at={m.created}>
            <DigestView job={job} followed={new Set(data.echo.tracking.map((x) => x.conversation_id))} />
          </EchoSaid>
        ),
      });
    else if (job?.status === 'clarify')
      rows.push({
        at: m.created,
        key,
        node: (
          <EchoSaid at={m.created}>
            <ClarifyCard job={job} onSend={ask} />
          </EchoSaid>
        ),
      });
    else if (job?.status === 'answered')
      rows.push({
        at: m.created,
        key,
        node: (
          <EchoSaid at={m.created}>
            <AnswerView job={job} feedback={job.id === lastAnswer} onSend={(text, o) => (o?.plan ? startPlan(text, o.from, o.anyway) : ask(text))} />
            {!runningId && !pending && i === data.messages.length - 1 && job.state.trip_choices?.length ? (
              <TripChoices
                choices={job.state.trip_choices}
                onPick={(id) => void act(job.id, () => echoApi.chooseTrip(job.id, id, currentLanguage()))}
              />
            ) : null}
          </EchoSaid>
        ),
      });
    else if (job?.status === 'failed')
      rows.push({
        at: m.created,
        key,
        node: (
          <EchoSaid at={m.created}>
            {job.state.retry ? (
              <RetryPanel problem={job.state.retry} done={job.state.echo?.done} onRetry={() => again(job)} />
            ) : (
              <AppText tone="bad">{t('chat.failed', { error: serverText(job.error) || '?' })}</AppText>
            )}
          </EchoSaid>
        ),
      });
  });
  data.reminders
    .filter((r) => !/^digest:/.test(r.key ?? ''))
    .forEach((r) =>
      rows.push({
        at: r.created,
        key: `r${r.id}`,
        reminder: r.id,
        node: (
          <EchoSaid at={r.created}>
            <ReminderCard item={r} watches={today.watches} onDone={() => void act(r.id, () => echoApi.dismissReminder(r.id))} onLookBack={lookBack} onOpenLink={openLink} />
          </EchoSaid>
        ),
      }),
    );
  rows.sort((a, b) => a.at - b.at);
  const urgent = today.notices.reduce((n, x) => n + x.count, 0);
  // What Echo's last answer suggests asking next (or which fish the photo shows), sent word for word; else a few of the app's own.
  const last = data.messages[data.messages.length - 1];
  const next = (last?.role === 'assistant' && last.job_id && data.jobs[last.job_id]?.state.next_questions) || [];
  const starters = echo.tracking.length ? [t('echo.ask1'), t('echo.ask2'), t('echo.ask3')] : [t('echo.askNew1'), t('echo.askNew2')];
  const hints = runningId || pending ? [] : next.length ? next : starters;

  return (
    <Backdrop style={[styles.fill]}>
      <RemindersIntro visible={!!intro} onDone={() => setIntro(false)} />
      {/* The top bar: Plans (the history drawer), Echo with the followed spots (the Following sheet), New plan */}
      <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <Pressable onPress={() => router.push('/history')} accessibilityRole="button" accessibilityLabel={t('history.title')} style={styles.iconBtn}>
          {/* echo.js agentHead: two long lines and a short one */}
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d="M4 7h16M4 12h16M4 17h10" stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          </Svg>
        </Pressable>
        <Pressable onPress={() => router.push('/following')} accessibilityRole="button" style={styles.who}>
          <EchoAvatar size={28} />
          <View style={styles.name}>
            <AppText style={styles.title}>Echo</AppText>
            <View style={styles.followed}>
              <AppText tone="secondary" numberOfLines={1} style={styles.status}>
                {echo.tracking.length ? t('echo.following', { count: echo.tracking.length }) : t('echo.followedSpots')}
              </AppText>
              <ChevronRight size={13} color={Skin.grey} />
              {urgent ? <View style={[styles.urgent, { backgroundColor: colors.warn }]} /> : null}
            </View>
          </View>
        </Pressable>
        <Pressable onPress={() => router.push('/new')} accessibilityRole="button" style={[styles.newBtn, { backgroundColor: colors.accent }]}>
          <Plus size={16} color={Skin.onMain} strokeWidth={2.4} />
          <AppText style={styles.newText}>{t('echo.newPlan')}</AppText>
        </Pressable>
      </View>
      {/* The thread and the composer move with the keyboard frame by frame. */}
      <InEcho.Provider value>
        <KeyboardChatScrollView
          ref={scroll}
          offset={lift}
          style={{ opacity: placed ? 1 : 0 }}
          contentContainerStyle={styles.thread}
          keyboardShouldPersistTaps="handled"
          onScroll={onScroll}
          scrollEventThrottle={16}
          onContentSizeChange={() => atEnd.current && scroll.current?.scrollToEnd({ animated: false })}
        >
          <EchoSaid>
            <AppText style={styles.text}>{echo.tracking.length ? t('echo.hello') : t('echo.helloNew')}</AppText>
          </EchoSaid>
          {!echo.tracking.length ? (
            <View style={styles.hero}>
              <HeroArt width={180} />
              <AppText style={styles.heroTitle}>{t('echo.emptyTitle')}</AppText>
              <AppText style={styles.heroText}>{t('echo.emptyText')}</AppText>
              <Pressable onPress={() => router.push('/new')} accessibilityRole="button" style={[styles.heroGo, { backgroundColor: colors.accent }]}>
                <AppText style={styles.heroGoText}>{t('echo.emptyGo')}</AppText>
              </Pressable>
            </View>
          ) : null}
          {rows.map((r) => (
            <View
              key={r.key}
              onLayout={(e) => {
                if (r.reminder) cardY.current[r.reminder] = e.nativeEvent.layout.y;
              }}
              style={r.reminder && r.reminder === flash ? [styles.flash, { backgroundColor: colors.accentSoft }] : null}
            >
              {r.node}
            </View>
          ))}
          {urgent ? (
            <EchoSaid>
              <EchoCard title={t('echo.urgent', { count: urgent })} text={today.notices.map((n) => n.water).join(' · ')}>
                <EcButton label={t('echo.seeRules')} onPress={() => router.push('/following')} />
              </EchoCard>
            </EchoSaid>
          ) : null}
          {echo.pending.map((p) => (
            <EchoSaid key={p.id} at={p.at}>
              <PendingCard
                action={p}
                onApprove={() => void act(p.id, () => echoApi.approve(p.id, currentLanguage()))}
                onDismiss={() => void act(p.id, () => echoApi.dismiss(p.id))}
              />
            </EchoSaid>
          ))}
          {pending ? <UserBubble text={pending.text} pictures={pending.pictures} /> : null}
          {live ? (
            <EchoSaid>
              <ProgressView job={live} started={started} />
            </EchoSaid>
          ) : null}
          {hints.length ? (
            <View style={styles.asks}>
              {hints.map((q) => (
                <Pressable key={q} onPress={() => void ask(q)} accessibilityRole="button" style={styles.ask}>
                  <AppText style={styles.askText}>{q}</AppText>
                  <ChevronRight size={16} color={Skin.grey} />
                </Pressable>
              ))}
            </View>
          ) : null}
          {sendError ? <AppText tone="bad">{t(sendError, { defaultValue: sendError })}</AppText> : null}
        </KeyboardChatScrollView>
      </InEcho.Provider>

      {/* The composer (echo.js); ＋ also starts a new plan */}
      <KeyboardStickyView offset={{ opened: lift }} style={[styles.dock, { backgroundColor: Skin.dock }]}>
        {away ? (
          <View style={[styles.toEndRow, { backgroundColor: Skin.dock }]}>
            <Pressable onPress={() => toEnd(true)} accessibilityRole="button" accessibilityLabel={t('echo.toEnd')} hitSlop={8} style={styles.toEnd}>
              <ArrowDown size={16} color={Skin.onMain} strokeWidth={2.2} />
            </Pressable>
          </View>
        ) : null}
        <Composer
          state={composer}
          placeholder={t('echo.askPh')}
          busy={!!runningId}
          onSend={(text, pics) => void ask(text, pics)}
          more={[{ label: t('echo.newPlan'), go: () => router.push('/new') }]}
        />
        <AppText style={styles.note}>{t('chat.disclaimerShort')}</AppText>
      </KeyboardStickyView>
      <View style={{ height: tabSpace }} />
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  flash: { borderRadius: round(12) },
  note: { textAlign: 'center', fontSize: 11, lineHeight: 15, color: Skin.grey, marginTop: 4 },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 14, paddingBottom: 6 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flexShrink: 1 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: Skin.heavy },
  followed: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  status: { fontSize: 12, lineHeight: 16 },
  urgent: { marginLeft: 4, width: 8, height: 8, borderRadius: 4 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 13, borderRadius: round(999) },
  newText: { fontSize: 13, fontWeight: '700', color: Skin.onMain },
  asks: { gap: 8 },
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: round(14),
    borderWidth: 1,
    borderColor: Skin.line,
  },
  askText: { flex: 1, fontSize: 14, lineHeight: 20 },
  // A strip of its own over the composer (it rises with the keyboard), so the button never stands on the words
  toEndRow: { position: 'absolute', top: -36, left: 0, right: 0, height: 36, alignItems: 'center', justifyContent: 'center' },
  toEnd: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: Skin.main },
  thread: { paddingTop: 10, paddingBottom: 12, paddingHorizontal: 16, gap: 24 },
  text: { lineHeight: 24, fontSize: 15 },
  hero: { alignItems: 'center', paddingTop: 4, paddingHorizontal: 8, paddingBottom: 8 },
  heroTitle: { fontSize: 22, fontWeight: Skin.heavy, letterSpacing: -0.2, marginTop: 12, textAlign: 'center' },
  heroText: { marginTop: 6, marginBottom: 14, fontSize: 14, lineHeight: 22, color: Skin.grey, textAlign: 'center' },
  heroGo: { alignSelf: 'stretch', paddingVertical: 14, borderRadius: round(14), alignItems: 'center' },
  heroGoText: { fontSize: 15, fontWeight: '700', color: Skin.onMain },
  dock: { paddingTop: 4, paddingHorizontal: 12, paddingBottom: 4 },
});
