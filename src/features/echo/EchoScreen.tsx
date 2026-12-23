import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUp, ChevronRight, Menu, Mic, Plus, Star, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Glass } from '@/components/ui/glass';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { currentLanguage } from '@/i18n';
import { echoApi, type EchoState, type Reminder } from '@/services/api/echo';
import type { Job, Message } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';
import { postsApi } from '@/services/api/posts';
import { watchesApi, type TodayData } from '@/services/api/watches';
import { prefs } from '@/storage';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Radius, Spacing, Typography, useTheme, withAlpha } from '@/theme';
import { nice } from '../community/post-text';
import { asUpload } from '../log/picked';
import { withAttachments, type Attachment } from '../plan/attachments';
import { openLink } from '../plan/Markdown';
import { AnswerView, AssistantBlock, ClarifyCard, ProgressView, UserBubble } from '../plan/components/JobViews';
import { planLinks } from '../plan/plan-links';
import { useJobPolling } from '../plan/useJobPolling';
import { AttachPanel, PANEL_MS, type AttachChoice } from './AttachPanel';
import { AttachSheet, type SheetKind } from './AttachSheet';
import { DigestView, EchoCard, EchoSaid, PendingCard, ReminderCard } from './EchoCards';
import { EchoAvatar } from './EchoAvatar';
import { EchoDrawer } from './EchoDrawer';
import { INTRO_SEEN, RemindersIntro, sendLocation } from './RemindersIntro';

type Loaded = { echo: EchoState; today: TodayData; reminders: Reminder[]; messages: Message[]; jobs: Record<string, Job> };
// The header floats over the thread: portrait, then the name pill overlapping its bottom edge.
const PORTRAIT = 72;
const NAME = 36;
const OVERLAP = 6; // more would cover the fish in Echo's mouth
const HEADER = PORTRAIT + NAME - OVERLAP;

type Row = { at: number; key: string; node: React.ReactNode };

/**
 * Echo, the app's agent and home (laid out like a chat with one companion): round glass buttons for the side drawer
 * (left: start something, latest chats, settings) and the followed spots (right), Echo's portrait and glass name pill
 * in the middle, all floating over one thread of what Echo did (daily briefings, reminders, answers, actions waiting for an OK) and the
 * user's questions, with the composer above the floating tab bar. Plans open as their own pages (a plan Echo offers starts its own conversation).
 */
export function EchoScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const lift = tabSpace - Spacing.sm; // how far the composer sits above the keyboard's top when the keyboard is down
  const chosen = useResearchPrefs((s) => s.chosen);
  const scroll = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  // The ＋ menu under the composer, the picker it opened, and what the next message carries.
  const [panel, setPanel] = useState(false);
  const [sheet, setSheet] = useState<{ kind: SheetKind; open: boolean }>({ kind: 'plan', open: false });
  const [attached, setAttached] = useState<Attachment[]>([]);
  const [intro, setIntro] = useState(false);
  const [drawer, setDrawer] = useState(false);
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

  /** Sends a message; false when it did not reach the server. */
  const ask = async (text: string) => {
    const message = text.trim();
    if (!message || runningId || !data) return false;
    setPending(message);
    setSendError(null);
    try {
      const { sources, social } = chosen();
      const res = await plansApi.start({ message, conversationId: data.echo.conversation_id, sources, social, language: currentLanguage() });
      setRunningId(res.job_id);
      return true;
    } catch (err) {
      setPending(null);
      setSendError((err as Error).message);
      return false;
    }
  };

  // The composer empties at once and gets its content back if the message did not go out.
  const send = async () => {
    const items = attached;
    setDraft('');
    setAttached([]);
    setPanel(false);
    if (await ask(withAttachments(draft, items, (k) => t(`attach.line.${k}`)))) return;
    setDraft(draft);
    setAttached(items);
  };

  // Newest first, so what was just added is in view in the tray.
  const toggle = (item: Attachment) => setAttached((old) => (old.some((a) => a.key === item.key) ? old.filter((a) => a.key !== item.key) : [item, ...old]));

  // The research endpoint takes no pictures, so a photo goes as the fish the server sees on it (the photo is not kept).
  // Once Echo can look at pictures itself, upload the photo with the message instead.
  const addPhoto = async (fromCamera: boolean) => {
    setSendError(null);
    if (fromCamera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setSendError('log.noCamera');
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
    const r = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const photo = r.canceled ? null : r.assets[0];
    if (!photo) return;
    const item: Attachment = { key: `photo:${photo.uri}`, kind: 'photo', title: t('attach.reading'), image: photo.uri, busy: true };
    const drop = (why: string) => {
      setAttached((old) => old.filter((a) => a.key !== item.key));
      setSendError(why);
    };
    setAttached((old) => [item, ...old.filter((a) => a.key !== item.key)]);
    try {
      const guess = await postsApi.identify(asUpload(photo));
      if (!guess.fish_visible || !guess.species) return drop('attach.noFish');
      const read = {
        title: nice(guess.species),
        detail: [
          guess.confidence ? t('fishId.sure', { n: Math.round(guess.confidence * 100) }) : '',
          guess.alternatives?.length ? `${t('fishId.couldBe')} ${guess.alternatives.map(nice).join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        busy: false,
      };
      setAttached((old) => old.map((a) => (a.key === item.key ? { ...a, ...read } : a)));
    } catch (err) {
      drop((err as Error).message);
    }
  };

  const choose = (choice: AttachChoice) => {
    if (choice === 'album' || choice === 'camera') void addPhoto(choice === 'camera').catch((err: Error) => setSendError(err.message));
    else setSheet({ kind: choice, open: true });
  };

  // The menu takes the keyboard's place: opening one closes the other.
  const togglePanel = () => {
    if (!panel) {
      input.current?.blur();
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), PANEL_MS + 30);
    }
    setPanel(!panel);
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
    else if (job?.status === 'clarify')
      rows.push({ at: m.created, key, node: <ClarifyCard job={job} answered={i < data.messages.length - 1 || !!pending} onSend={ask} /> });
    else if (job?.status === 'answered')
      rows.push({
        at: m.created,
        key,
        node: (
          <AnswerView
            job={job}
            feedback={job.id === lastAnswer}
            plans={(id) => planCardAt.get(id) === job.id}
            onSend={(text, o) => (o?.plan ? startPlan(text, job.id, o.anyway) : ask(text))}
          />
        ),
      });
    else if (job?.status === 'failed')
      rows.push({
        at: m.created,
        key,
        node: (
          <AssistantBlock>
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
  // What to ask next: the follow-ups of Echo's last answer, else about the followed spots. A question Echo is waiting
  // on comes with its own answers.
  const lastJob = data.jobs[data.messages.at(-1)?.job_id ?? ''];
  const followUps = lastJob?.status === 'answered' ? (lastJob.state.next_questions ?? []) : [];
  const starters = echo.tracking.length
    ? [...echo.tracking.slice(0, 2).map((s) => t('echo.askSpot', { water: s.water, species: s.species })), t('echo.ask3')]
    : [t('echo.askNew1'), t('echo.askNew2'), t('echo.askNew3')];
  const questions = followUps.length ? followUps : starters;
  const fresh = !rows.length && !pending;
  const showQuestions = !fresh && !runningId && !pending && !panel && !draft && !attached.length && lastJob?.status !== 'clarify';

  const top = insets.top + 4;
  const canSend = (!!draft.trim() || !!attached.length) && !runningId && !attached.some((a) => a.busy);
  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <RemindersIntro visible={intro} onDone={() => setIntro(false)} />
      {drawer ? <EchoDrawer urgent={urgent} onClose={() => setDrawer(false)} /> : null}
      {/* The thread and the composer move with the keyboard frame by frame. The composer rests above the floating tab
          bar and, with the keyboard up, right on the keyboard: both rise by the keyboard minus the tab bar's room. */}
      <KeyboardChatScrollView
        ref={scroll}
        offset={lift}
        contentContainerStyle={[styles.thread, { paddingTop: top + HEADER + Spacing.md }]}
        keyboardShouldPersistTaps="handled"
      >
        {fresh ? (
          <EchoSaid>
            <AppText>{t(echo.tracking.length ? 'echo.hello' : 'echo.helloNew')}</AppText>
            <View style={[styles.welcome, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="h1">{t('echo.emptyTitle')}</AppText>
              <AppText tone="secondary">{t('echo.emptyText')}</AppText>
              <View>
                {questions.map((q) => (
                  <Pressable
                    key={q}
                    onPress={() => void ask(q)}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.question,
                      { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <AppText variant="body" style={styles.flex}>
                      {q}
                    </AppText>
                    <ChevronRight size={18} color={colors.accentText} />
                  </Pressable>
                ))}
              </View>
              <Button label={t('echo.newPlan')} onPress={() => router.push('/new')} />
            </View>
          </EchoSaid>
        ) : null}
        {rows.map((r) => (
          <View key={r.key}>{r.node}</View>
        ))}
        {urgent ? (
          <EchoSaid>
            <EchoCard title={t('echo.urgent', { count: urgent })} text={today.notices.map((n) => n.water).join(' · ')}>
              <Button small variant="secondary" label={t('echo.seeRules')} onPress={() => router.push('/following')} />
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
      </KeyboardChatScrollView>

      {/* After the thread, so the glass sees what scrolls under it. Touches between the buttons go to the thread. */}
      <View style={[styles.top, { paddingTop: top }]} pointerEvents="box-none">
        {/* The thread fades out on its way up, so the status bar stays readable. */}
        <LinearGradient
          colors={[colors.background, withAlpha(colors.background, 0.85), withAlpha(colors.background, 0)]}
          locations={[0, top / (top + HEADER), 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <RoundButton label={t('history.title')} onPress={() => setDrawer(true)}>
          <Menu size={22} color={colors.text} />
        </RoundButton>
        <View style={styles.who} accessibilityRole="header" accessibilityLabel="Echo" pointerEvents="none">
          <EchoAvatar size={PORTRAIT} />
          <Glass radius={NAME / 2} style={styles.name}>
            <AppText variant="h3" style={styles.nameText}>
              Echo
            </AppText>
          </Glass>
        </View>
        <RoundButton label={t('following.title')} onPress={() => router.push('/following')} badge={urgent}>
          <Star size={21} color={colors.text} />
        </RoundButton>
      </View>

      <KeyboardStickyView offset={{ opened: lift }} style={styles.dock}>
        {showQuestions ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.hints}
            keyboardShouldPersistTaps="handled"
          >
            {questions.map((q) => (
              <Chip key={q} label={q} onPress={() => void ask(q)} />
            ))}
          </ScrollView>
        ) : null}
        <View style={[styles.composer, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          {attached.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tray} keyboardShouldPersistTaps="handled">
              {attached.map((a) => (
                <View key={a.key} style={[styles.attached, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {a.image ? <Image source={a.image} style={styles.thumb} contentFit="cover" /> : null}
                  <View style={styles.attachedText}>
                    <AppText variant="tiny" tone="secondary">
                      {t(`attach.line.${a.kind}`)}
                    </AppText>
                    <AppText variant="caption" numberOfLines={1}>
                      {a.title}
                    </AppText>
                  </View>
                  <Pressable onPress={() => toggle(a)} accessibilityRole="button" accessibilityLabel={t('attach.remove', { name: a.title })} hitSlop={10}>
                    <X size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.inputRow}>
            <Pressable
              onPress={togglePanel}
              accessibilityRole="button"
              accessibilityLabel={t('attach.open')}
              accessibilityState={{ expanded: panel }}
              hitSlop={6}
              style={styles.side}
            >
              <View style={panel && styles.turned}>
                <Plus size={22} color={colors.text} />
              </View>
            </Pressable>
            <TextInput
              ref={input}
              value={draft}
              onChangeText={setDraft}
              onFocus={() => setPanel(false)}
              placeholder={t('echo.askPh')}
              placeholderTextColor={colors.muted}
              multiline
              style={[Typography.bodyRegular, styles.input, { color: colors.text }]}
            />
            {draft.trim() || attached.length ? (
              <Pressable
                onPress={() => void send()}
                disabled={!canSend}
                accessibilityRole="button"
                accessibilityLabel={t('common.send')}
                style={[styles.send, { backgroundColor: colors.accent, opacity: canSend ? 1 : 0.4 }]}
              >
                <ArrowUp size={18} color={colors.onAccent} strokeWidth={2.6} />
              </Pressable>
            ) : (
              // No speech recognition in Expo Go: the mic opens the keyboard, whose own mic key dictates.
              // Upgrade to in-app voice (expo-speech-recognition) once the app ships as a development build.
              <Pressable onPress={() => input.current?.focus()} accessibilityRole="button" accessibilityLabel={t('echo.voice')} hitSlop={6} style={styles.side}>
                <Mic size={22} color={colors.text} />
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardStickyView>
      <AttachPanel open={panel} onPick={choose} />
      <AttachSheet
        kind={sheet.kind}
        visible={sheet.open}
        echoId={echo.conversation_id}
        attached={attached}
        onToggle={toggle}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
      />
      <View style={{ height: tabSpace }} />
    </View>
  );
}

/** A round glass button of the Echo header; the count badge sits on its edge, outside the glass. */
function RoundButton({ label, onPress, badge = 0, children }: { label: string; onPress: () => void; badge?: number; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => pressed && styles.pressed}>
      <Glass radius={23} interactive style={styles.round}>
        {/* In a View so the web paints the icon above the glass layers. */}
        <View>{children}</View>
      </Glass>
      {badge ? (
        <View style={[styles.badge, { backgroundColor: colors.warn, borderColor: colors.background }]}>
          <AppText variant="tiny" style={{ color: colors.onAccent }}>
            {badge > 9 ? '9+' : badge}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  round: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.94 }] },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  who: { alignItems: 'center' },
  name: { height: NAME, marginTop: -OVERLAP, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  nameText: { fontSize: 17, fontWeight: '700' },
  thread: { padding: Spacing.md, gap: Spacing.md },
  welcome: { gap: Spacing.sm + 4, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth },
  dock: { paddingHorizontal: Spacing.md, paddingTop: Spacing.xs, gap: Spacing.sm },
  // The questions run to the screen edges instead of being cut at the page margin.
  bleed: { marginHorizontal: -Spacing.md },
  hints: { gap: Spacing.sm, paddingHorizontal: Spacing.md },
  question: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48, paddingVertical: 12 },
  flex: { flex: 1 },
  composer: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 24, overflow: 'hidden' },
  tray: { gap: Spacing.sm, paddingHorizontal: Spacing.sm + 4, paddingTop: Spacing.sm + 4 },
  attached: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: 230,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  attachedText: { flexShrink: 1 },
  thumb: { width: 34, height: 34, borderRadius: Radius.sm },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', minHeight: 48, paddingHorizontal: 6, paddingVertical: 4, gap: 4 },
  turned: { transform: [{ rotate: '45deg' }] },
  side: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, maxHeight: 120, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 10 },
  send: { width: 36, height: 36, margin: 2, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
