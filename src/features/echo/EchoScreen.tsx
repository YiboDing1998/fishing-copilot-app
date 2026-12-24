import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowUp, Plus } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { useVoiceInput } from '@/components/app/voice-input';
import { menu } from '@/components/ui/menu';
import { echoPicturesApi } from '@/services/api/echo-pictures';
import { PictureTray } from './PictureTray';
import { usePictures, type Picture } from './usePictures';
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
import { Spacing, useTheme } from '@/theme';
import { openLink } from '../plan/Markdown';
import { AnswerView, ClarifyCard, InEcho, ProgressView, UserBubble } from '../plan/components/JobViews';
import { planLinks } from '../plan/plan-links';
import { useJobPolling } from '../plan/useJobPolling';
import { DigestView, EcButton, EchoCard, EchoSaid, PendingCard, PHASE_COLOR, ReminderCard } from './EchoCards';
import { EchoAvatar } from './EchoAvatar';
import { HeroArt } from './HeroArt';
import { useOpeningQuestions } from './useOpeningQuestions';
import { INTRO_SEEN, RemindersIntro, sendLocation } from './RemindersIntro';

type Loaded = { echo: EchoState; today: TodayData; reminders: Reminder[]; messages: Message[]; jobs: Record<string, Job>; pictures: Record<string, string[]> };
type Row = { at: number; key: string; reminder?: string; node: React.ReactNode };

/**
 * Echo, the app's agent and home, laid out as the web app's echo.js: the top bar (Plans drawer, Echo, New plan), the
 * followed spots as chips (the last opens the Following sheet), one thread of what Echo did (daily briefings,
 * reminders, answers, actions waiting for an OK) and the user's questions, then the composer above the tab bar.
 * Plans open as their own pages (a plan Echo offers starts its own conversation).
 */
export function EchoScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const lift = tabSpace - Spacing.sm; // how far the composer sits above the keyboard's top when the keyboard is down
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [inputHeight, setInputHeight] = useState(38);
  const [pending, setPending] = useState<{ text: string; pictures: string[] } | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const { pictures, setPictures, add, upload, remove } = usePictures(setSendError);
  const voice = useVoiceInput('echo', (text) => setDraft((d) => [d.trim(), text].filter(Boolean).join(' ')));

  // A tapped notification: the thread opens at its reminder's card (focus = the reminder's id) instead of the end,
  // until the user asks something or leaves Echo.
  const { focus, at } = useLocalSearchParams<{ focus?: string; at?: string }>();
  const cardY = useRef<Record<string, number>>({});
  const left = useRef<string | undefined>(undefined);
  const shown = useRef<Loaded | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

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
    const onCard = !!focus && at !== left.current && !!data?.reminders.some((r) => r.id === focus);
    if (onCard && shown.current === data) return;
    const id = setTimeout(
      () => {
        if (!onCard) return scroll.current?.scrollToEnd({ animated: !!data });
        shown.current = data;
        scroll.current?.scrollTo({ y: Math.max(0, (cardY.current[focus] ?? 0) - 12), animated: true });
        setFlash(focus);
      },
      onCard ? 300 : 80, // the whole thread is laid out before a card in the middle of it has its place
    );
    return () => clearTimeout(id);
  }, [data, pending, live, focus, at]);
  useEffect(() => {
    if (!flash) return;
    const id = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(id);
  }, [flash]);

  const ask = async (text: string, withPictures: Picture[] = []) => {
    const message = text.trim();
    if ((!message && !withPictures.length) || runningId || !data) return;
    left.current = at;
    setDraft('');
    if (withPictures.length) setPictures([]);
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
      setDraft(text);
      if (withPictures.length) setPictures(withPictures);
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
  const lookBack = async (cid: string, when: string) => {
    try {
      await plansApi.start({ message: t('echo.lookBackAsk', { when }), conversationId: cid, language: currentLanguage() });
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
  // "Was this helpful?" only under Echo's latest answer, not under every reply.
  const lastAnswer = data.messages.reduce<string | undefined>((id, m) => (m.job_id && data.jobs[m.job_id]?.status === 'answered' ? m.job_id : id), undefined);
  // A plan's card shows once, under the latest answer that mentions it ("started" and later "done" are the same plan).
  const planCardAt = new Map<string, string>();
  data.messages.forEach((m) => {
    const job = m.job_id ? data.jobs[m.job_id] : undefined;
    if (job?.status === 'answered') planLinks(job).forEach((p) => planCardAt.set(p.id, job.id));
  });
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
            <AnswerView
              job={job}
              feedback={job.id === lastAnswer}
              plans={(id) => planCardAt.get(id) === job.id}
              onSend={(text, o) => (o?.plan ? startPlan(text, o.from, o.anyway) : ask(text))}
            />
          </EchoSaid>
        ),
      });
    else if (job?.status === 'failed')
      rows.push({
        at: m.created,
        key,
        node: (
          <EchoSaid at={m.created}>
            <AppText tone="bad">{t('chat.failed', { error: serverText(job.error) || '?' })}</AppText>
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
            <ReminderCard item={r} onDone={() => void act(() => echoApi.dismissReminder(r.id))} onLookBack={lookBack} onOpenLink={openLink} />
          </EchoSaid>
        ),
      }),
    );
  rows.sort((a, b) => a.at - b.at);
  const urgent = today.notices.reduce((n, x) => n + x.count, 0);
  const hints = echo.tracking.length ? [t('echo.ask1'), t('echo.ask2'), t('echo.ask3')] : [t('echo.askNew1'), t('echo.askNew2')];

  // A picture still on its way, or one that failed, holds the message back: it would go without it.
  const canSend = (!!draft.trim() || !!pictures.length) && pictures.every((p) => p.id) && !runningId;
  const pick = (fromCamera: boolean) => add(fromCamera).catch((err: Error) => setSendError(err.message));
  const more = () =>
    menu(t('echo.add'), [
      { label: t('echo.takePhoto'), go: () => void pick(true) },
      { label: t('echo.pickPhotos'), go: () => void pick(false) },
      { label: t('echo.newPlan'), go: () => router.push('/new') },
    ]);
  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <RemindersIntro visible={!!intro} onDone={() => setIntro(false)} />
      {/* The top bar (echo.js agentHead): Plans (the history drawer), Echo, New plan */}
      <View style={[styles.top, { paddingTop: insets.top + 8, borderBottomColor: LINE }]}>
        <Pressable onPress={() => router.push('/history')} accessibilityRole="button" accessibilityLabel={t('history.title')} style={styles.iconBtn}>
          {/* echo.js agentHead: two long lines and a short one */}
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path d="M4 7h16M4 12h16M4 17h10" stroke={colors.text} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          </Svg>
        </Pressable>
        <View style={styles.who} accessibilityRole="header">
          <EchoAvatar size={30} />
          <View style={styles.name}>
            <AppText style={styles.title}>Echo</AppText>
            {!echo.tracking.length ? (
              <AppText tone="secondary" numberOfLines={1} style={styles.status}>
                {t('echo.status')}
              </AppText>
            ) : null}
          </View>
        </View>
        <Pressable onPress={() => router.push('/new')} accessibilityRole="button" style={[styles.newBtn, { backgroundColor: colors.accent }]}>
          <Plus size={16} color="#142012" strokeWidth={2.4} />
          <AppText style={styles.newText}>{t('echo.newPlan')}</AppText>
        </Pressable>
      </View>
      {/* The followed spots as chips; the last chip opens the Following sheet (echo.js following()) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.stripBox, { borderBottomColor: LINE }]} contentContainerStyle={styles.strip}>
        {echo.tracking.map((x) => (
          <Pressable key={x.id} onPress={() => router.push({ pathname: '/spot/[id]', params: { id: x.conversation_id } })} style={styles.chip}>
            <View style={[styles.dot, { backgroundColor: PHASE_COLOR[x.phase] ?? '#5f7a72' }]} />
            <AppText style={styles.chipText}>{x.water}</AppText>
            {x.trip_date ? <AppText style={styles.chipDate}>{x.trip_date.slice(5).replace('-', '/')}</AppText> : null}
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/following')} style={[styles.chip, styles.manage]}>
          <AppText tone="secondary" style={styles.chipText}>
            {echo.tracking.length ? t('echo.manage') : t('echo.followedSpots')}
          </AppText>
          <AppText tone="secondary" style={styles.chev}>
            ›
          </AppText>
          {urgent ? <View style={[styles.urgent, { backgroundColor: colors.warn }]} /> : null}
        </Pressable>
      </ScrollView>

      {/* The thread and the composer move with the keyboard frame by frame. */}
      <InEcho.Provider value>
        <KeyboardChatScrollView ref={scroll} offset={lift} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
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
                onApprove={() => void act(() => echoApi.approve(p.id, currentLanguage()))}
                onDismiss={() => void act(() => echoApi.dismiss(p.id))}
              />
            </EchoSaid>
          ))}
          {pending ? <UserBubble text={pending.text} pictures={pending.pictures} /> : null}
          {live ? (
            <EchoSaid>
              <ProgressView job={live} started={started} />
            </EchoSaid>
          ) : null}
          {sendError ? <AppText tone="bad">{t(sendError, { defaultValue: sendError })}</AppText> : null}
        </KeyboardChatScrollView>
      </InEcho.Provider>

      {/* The composer (echo.js): a few things to ask, then ＋ (a photo, or a new plan), the box, the microphone and Send */}
      <KeyboardStickyView offset={{ opened: lift }} style={[styles.dock, { borderTopColor: LINE, backgroundColor: colors.background }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hints} keyboardShouldPersistTaps="handled">
          {hints.map((q) => (
            <Pressable key={q} onPress={() => void ask(q)} style={styles.hint}>
              <AppText style={styles.hintText}>{q}</AppText>
            </Pressable>
          ))}
        </ScrollView>
        <PictureTray pictures={pictures} onRemove={remove} onRetry={(p) => void upload(p)} />
        <View style={styles.composer}>
          {voice.bar ?? (
            <>
              <Pressable onPress={more} accessibilityRole="button" accessibilityLabel={t('echo.add')} style={[styles.sq, { backgroundColor: '#1C2E2B' }]}>
                <Plus size={20} color={colors.text} strokeWidth={2.2} />
              </Pressable>
              <TextInput
                ref={input}
                value={draft}
                onChangeText={setDraft}
                placeholder={t('echo.askPh')}
                placeholderTextColor={colors.muted}
                multiline
                // The web draws a multiline box as a <textarea>, two rows tall and not growing: one row, grown to its text
                // up to maxHeight (the web app's .ec-input), so it lines up with ＋ and Send.
                rows={1}
                onContentSizeChange={(e) => Platform.OS === 'web' && setInputHeight(e.nativeEvent.contentSize.height)}
                onKeyPress={(e) => {
                  // The web preview: Enter sends, Shift+Enter makes a new line (as the web app).
                  const k = e.nativeEvent as { key: string; shiftKey?: boolean };
                  if (k.key === 'Enter' && !k.shiftKey && Platform.OS === 'web') {
                    e.preventDefault();
                    if (canSend) void ask(draft, pictures);
                  }
                }}
                style={[styles.input, { color: colors.text }, Platform.OS === 'web' && { height: inputHeight }]}
              />
              {voice.button}
              <Pressable
                onPress={() => void ask(draft, pictures)}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel={t('common.send')}
                style={[styles.sq, { backgroundColor: colors.accent, opacity: canSend ? 1 : 0.4 }]}
              >
                <ArrowUp size={18} color="#142012" strokeWidth={2.2} />
              </Pressable>
            </>
          )}
        </View>
      </KeyboardStickyView>
      <View style={{ height: tabSpace }} />
    </View>
  );
}

const LINE = '#1A2B28';

const styles = StyleSheet.create({
  flash: { borderRadius: 12 },
  fill: { flex: 1 },
  // The web app's phone sizes (shell.css @media (max-width: 750px))
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingBottom: 8, borderBottomWidth: 1 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { minWidth: 0 },
  title: { fontSize: 17, fontWeight: '700' },
  status: { fontSize: 12, marginTop: 2 },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 999 },
  newText: { fontSize: 13.5, fontWeight: '700', color: '#142012' },
  stripBox: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1 },
  strip: { gap: 8, paddingVertical: 8, paddingHorizontal: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#233936',
    backgroundColor: '#121F1D',
  },
  manage: { backgroundColor: 'transparent' },
  chipText: { fontSize: 13, fontWeight: '600' },
  chipDate: { fontSize: 11.5, color: '#97AAA4', fontWeight: '500' },
  chev: { fontSize: 15 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  urgent: { position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4 },
  thread: { paddingVertical: 14, paddingHorizontal: 12, gap: 20 },
  text: { lineHeight: 24, fontSize: 15 },
  hero: { alignItems: 'center', paddingTop: 4, paddingHorizontal: 8, paddingBottom: 8 },
  heroTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, marginTop: 12, textAlign: 'center' },
  heroText: { marginTop: 6, marginBottom: 14, fontSize: 14, lineHeight: 22, color: '#B9C9C2', textAlign: 'center' },
  heroGo: { alignSelf: 'stretch', paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  heroGoText: { fontSize: 15, fontWeight: '700', color: '#182515' },
  dock: { paddingTop: 6, paddingHorizontal: 10, paddingBottom: 8, borderTopWidth: 1 },
  hints: { gap: 6, paddingHorizontal: 2, paddingTop: 2, paddingBottom: 8 },
  hint: { borderWidth: 1, borderColor: '#233936', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 11 },
  hintText: { fontSize: 12.5, color: '#C3D3CC' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 5,
    borderRadius: 16,
    backgroundColor: '#152321',
    borderWidth: 1,
    borderColor: '#223633',
  },
  sq: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 120, fontSize: 16, lineHeight: 22, paddingVertical: 8, paddingHorizontal: 4 },
});
