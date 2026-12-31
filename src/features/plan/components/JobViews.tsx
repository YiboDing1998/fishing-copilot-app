import React, { createContext, useContext, useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image } from 'expo-image';
import { AppText } from '@/components/ui/app-text';
import { dialog } from '@/components/ui/dialog';
import { currentLanguage } from '@/i18n';
import { serverText } from '@/i18n/server-text';
import { appRoute } from '@/services/api/echo';
import * as push from '@/services/push';
import { serverUrl } from '@/services/api/client';
import { plansApi } from '@/services/api/plans';
import type { FishPhoto, Job, Source, TripLog } from '@/services/api/plan-types';
import { useMyPosts } from '@/services/queries';
import { useAuthStore } from '@/stores/authStore';
import { Radius, Skin, Spacing, useTheme, round } from '@/theme';
import { logFromPlan } from '../../log/from-plan';
import { logsOf } from '../../log/outing';
import { chatSteps } from '../chat-steps';
import { STAGES } from '../labels';
import { Markdown, openLink } from '../Markdown';
import { LinkText, StatusBadge } from './bits';

/** Inside Echo's thread (EchoSaid around each answer) rather than a spot page's chat (bubbles). */
export const InEcho = createContext(false);

const WEEK_ZH = '日一二三四五六';
/** A day as the web app writes it (jobs.js dayWords): 12月15日 周二 / Tue, Dec 15. */
function dayWords(d: Date) {
  return currentLanguage() === 'zh'
    ? `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK_ZH[d.getDay()]}`
    : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
/** Dates in a message read as days (jobs.js niceDates): "2026-12-15" → 12月15日 周二. */
export function niceDates(text: string) {
  return text.replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g, (_, y, m, d) => dayWords(new Date(+y, +m - 1, +d)));
}
/** A message's time (jobs.js stamp): 今天 17:49, 昨天 09:12, 12月9日 周三 18:40. */
function stamp(t: number) {
  const zh = currentLanguage() === 'zh';
  const d = new Date(t * 1000);
  const clock = d.toLocaleTimeString(zh ? 'zh-CN' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: !zh });
  const days = Math.round((new Date(new Date().toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000);
  return `${days === 0 ? (zh ? '今天' : 'Today') : days === 1 ? (zh ? '昨天' : 'Yesterday') : dayWords(d)} ${clock}`;
}

/** What the angler sent. With pictures and no words the server stores "[图片]" or "[Pictures]" as the text: not shown. */
export function UserBubble({ text, at, pictures = [] }: { text: string; at?: number; pictures?: string[] }) {
  const { colors } = useTheme();
  const inEcho = useContext(InEcho);
  const words = pictures.length && /^\[(图片|Pictures)\]$/.test(text) ? '' : text;
  return (
    <View style={[styles.user, inEcho && styles.userEcho, { backgroundColor: colors.userBubble }]}>
      {at ? <AppText style={styles.userTime}>{stamp(at)}</AppText> : null}
      {pictures.length ? (
        <View style={styles.userPictures}>
          {pictures.map((uri) => (
            <Image key={uri} source={uri} style={styles.userPicture} contentFit="cover" />
          ))}
        </View>
      ) : null}
      {words ? <AppText style={styles.userText}>{niceDates(words)}</AppText> : null}
    </View>
  );
}

/** An answer: on a spot page a bubble on the left with FISHING COPILOT and the time over it (shell.css .spot-thread
 *  .msg.assistant); in Echo only the content, since EchoSaid has Echo's mark, name and time around it. */
export function AssistantBlock({ children, label, at }: { children: React.ReactNode; label?: string; at?: number }) {
  const { colors } = useTheme();
  if (useContext(InEcho)) return <View style={styles.assistant}>{children}</View>;
  return (
    <View style={[styles.bubble, { borderColor: colors.border }]}>
      <View style={styles.bubbleHead}>
        <AppText style={[styles.bubbleWho, { color: colors.accent }]}>{label ?? 'FISHING COPILOT'}</AppText>
        {at ? <AppText style={styles.bubbleTime}>{stamp(at)}</AppText> : null}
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

/** Stop: the plan's progress box has the web app's warm outlined button (.research-stop), a chat answer a quiet pill
 *  (.thinking-stop). */
function StopButton({ jobId, plan }: { jobId: string; plan?: boolean }) {
  const { t } = useTranslation();
  const [stopping, setStopping] = useState(false);
  const press = () => {
    setStopping(true);
    plansApi.stop(jobId).catch(() => setStopping(false));
  };
  if (plan) {
    return (
      <Pressable onPress={press} disabled={stopping} accessibilityRole="button" style={styles.stopPlan}>
        <AppText style={styles.stopPlanText}>{stopping ? t('chat.stopping') : t('chat.stop')}</AppText>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={press} disabled={stopping} accessibilityRole="button" hitSlop={8} style={styles.stopChat}>
      <AppText style={styles.stopChatText}>{stopping ? t('chat.stopping') : t('chat.stop')}</AppText>
    </Pressable>
  );
}

/** Three dots that light up in turn (.thinking-dots). */
function Dots() {
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(phase, { toValue: 3, duration: 1200, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }));
    loop.start();
    return () => loop.stop();
  }, [phase]);
  return (
    <View style={styles.dots}>
      {[0, 1, 2].map((i) => (
        <Animated.View
          key={i}
          style={[styles.dot, { opacity: phase.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' }) }]}
        />
      ))}
    </View>
  );
}

/** What Echo is doing for this answer, step by step, with the time it has taken (owner 12/25: not a bar, nobody knows the total). */
function ThinkingView({ job, secs }: { job: Job; secs: number }) {
  const { t } = useTranslation();
  return (
    <View style={styles.thinking}>
      <View style={styles.thinkingHead}>
        <Dots />
        <AppText style={styles.thinkingTitle}>{serverText('Thinking')}</AppText>
        <AppText style={styles.thinkingTime}>{secs}s</AppText>
        <StopButton jobId={job.id} />
      </View>
      <View style={styles.steps} accessibilityLiveRegion="polite">
        {chatSteps(job.events).map((step, i) => (
          <AppText key={i} style={[styles.step, !step.done && styles.stepNow]}>
            {`${step.done ? '✓' : '●'} ${t(`chat.step.${step.key}`)}${step.detail ? `${t('chat.stepOf')}${step.detail}` : ''}`}
          </AppText>
        ))}
      </View>
    </View>
  );
}

/** While a job runs: a light "Thinking" view for chat answers, the step list for a trip plan. */
export function ProgressView({ job, started }: { job: Job; started: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const secs = useElapsed(started);
  const admin = useAuthStore((st) => st.admin);
  const s = job.state;
  const chat = s.mode === 'chat' || s.phase === 'intake' || s.phase === 'chat';
  if (chat) {
    return (
      <AssistantBlock>
        <ThinkingView job={job} secs={secs} />
      </AssistantBlock>
    );
  }
  const done = new Set(s.done_stages ?? []);
  const current = s.phase === 'intake' ? 'intake' : s.stage;
  // Long links shortened to the site and the page's last part, so a line never runs off (jobs.js progressView)
  const short = (text: string) =>
    text.replace(/https?:\/\/(?:www\.)?([^/\s]+)(\/[^\s]*)?/g, (_, host: string, path?: string) => {
      const last = (path ?? '').split('/').filter(Boolean).pop() ?? '';
      return last ? `${host} › ${decodeURIComponent(last).replace(/[_-]+/g, ' ').slice(0, 48)}` : host;
    });
  const read = Object.values(s.sources ?? {}).filter((x) => (x as { state?: string }).state === 'read').length;
  return (
    <AssistantBlock>
      {/* dashboard.css .research-progress */}
      <LinearGradient colors={[Skin.card, Skin.card]} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.progress}>
        <View style={styles.head}>
          <AppText style={styles.progressTitle}>{t('chat.researching')}</AppText>
          <StopButton jobId={job.id} plan />
        </View>
        <View style={styles.tasks}>
          {STAGES.map((key) => {
            const isDone = done.has(key);
            const on = isDone || key === current;
            return (
              <View key={key} style={styles.stage}>
                <AppText style={[styles.marker, { color: on ? colors.accent : Skin.grey }]}>{isDone ? '✓' : key === current ? '●' : '○'}</AppText>
                <AppText style={[styles.task, { color: on ? Skin.ink : Skin.grey }]}>{t(`stage.${key}`)}</AppText>
              </View>
            );
          })}
        </View>
        {(s.candidates ?? []).length ? (
          <View style={styles.cands}>
            {[...(s.candidates ?? [])]
              .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
              .map((c) => (
                <View key={c.id} style={styles.head}>
                  <AppText style={[styles.flex, styles.task]}>
                    {c.rank ? `#${c.rank} ` : ''}
                    {c.name}
                  </AppText>
                  <StatusBadge status={c.status} />
                </View>
              ))}
          </View>
        ) : null}
        {/* Owner 12/19: the server's own step log (in English) is for admins; anglers see the translated steps above. */}
        {admin ? (
          <View style={styles.log}>
            {job.events.slice(-6).map((e, i) => (
              <AppText key={i} style={styles.logLine}>
                {short(e.message)}
              </AppText>
            ))}
          </View>
        ) : null}
        <AppText style={styles.elapsed}>
          {t('chat.elapsed', { time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, reports: (s.reports ?? []).length, read })}
        </AppText>
      </LinearGradient>
      {s.trip || s.refresh ? <NotifyOffer /> : null}
    </AssistantBlock>
  );
}

/** While a plan is made: one small button, shown only when notifications are off but could be on (push.js offerButton). */
function NotifyOffer() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [state, setState] = useState<'hidden' | 'offer' | 'done' | string>('hidden');
  useEffect(() => {
    if (push.blocker()) return;
    void push.isOn().then(
      (on) => setState(on ? 'hidden' : 'offer'),
      () => undefined,
    );
  }, []);
  if (state === 'hidden') return null;
  if (state === 'done') return <AppText style={[styles.notifyDone, { color: colors.accentText }]}>{t('push.willNotify')}</AppText>;
  if (state !== 'offer') return <AppText style={[styles.notifySub, { color: colors.muted }]}>{t(state, { defaultValue: state })}</AppText>;
  return (
    <View style={styles.notify}>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          push.turnOn().then(
            () => setState('done'),
            (err: Error) => setState(err.message),
          )
        }
        style={[styles.notifyBtn, { borderColor: Skin.line, backgroundColor: Skin.card }]}
      >
        <AppText style={styles.notifyText}>{t('push.offer')}</AppText>
      </Pressable>
      <AppText style={[styles.notifySub, { color: colors.muted }]}>{t('push.offerSub')}</AppText>
    </View>
  );
}

/** A question before the work starts (jobs.js clarification): each answer a row with a round mark; the pick is ticked
 *  and the others fade. */
export function ClarifyCard({ job, onSend, at, picked }: { job: Job; onSend: (text: string) => void; at?: number; picked?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const inEcho = useContext(InEcho);
  const [tapped, setChosen] = useState<string | null>(null);
  // Answered before: the pick stays ticked; an answer typed instead leaves none ticked (jobs.js chosen)
  const chosen = picked?.trim() ?? tapped;
  return (
    <AssistantBlock label={t('chat.quickQuestion')} at={at}>
      <View style={inEcho && styles.clarify}>
        <AppText style={styles.question}>{niceDates(job.state.question ?? '')}</AppText>
        <View style={styles.options}>
          {(job.state.options ?? []).map((o) => {
            const on = chosen === o.trim();
            return (
              <Pressable
                key={o}
                disabled={chosen !== null}
                onPress={() => {
                  setChosen(o);
                  onSend(o);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.option, on && { backgroundColor: Skin.soft, borderColor: Skin.main }, chosen !== null && !on && styles.notChosen]}
              >
                <View style={[styles.radio, on ? { borderColor: colors.accent, backgroundColor: 'transparent' } : { borderColor: colors.muted }]}>
                  {on ? <AppText style={[styles.tick, { color: colors.accent }]}>✓</AppText> : null}
                </View>
                <AppText style={styles.optionText}>{niceDates(o)}</AppText>
              </Pressable>
            );
          })}
        </View>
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
 * A chat answer: Markdown text, what Echo did (one line each, which opens the plan), sources, and offers to make a full
 * plan. feedback=false hides "Was this helpful?" (Echo asks it only under its latest answer).
 */
export function AnswerView({
  job,
  onSend,
  label,
  at,
  feedback = true,
}: {
  job: Job;
  onSend: (text: string, opts?: { plan?: boolean; anyway?: boolean; from?: string }) => void;
  label?: string;
  at?: number;
  feedback?: boolean;
}) {
  const s = job.state;
  const offers = s.plan_offers ?? (s.plan_offer ? [s.plan_offer] : []);
  const sources = Array.isArray(s.sources) ? s.sources.filter((x) => x && typeof x.url === 'string') : [];
  return (
    <AssistantBlock label={label} at={at}>
      {(s.fish_photos ?? []).map((fish) =>
        fish.pictures?.length ? <FishPhotos key={fish.url} fish={fish} pictures={fish.pictures} /> : <FishFigure key={fish.url} fish={fish} />,
      )}
      <Markdown text={s.answer ?? ''} />
      {/* A plan the words above already link to is not linked a second time */}
      {(s.echo?.done ?? [])
        .filter((a) => !a.link || !s.answer?.includes(`](${a.link})`))
        .map((a) => (
          <DoneAction key={a.text} text={a.text} link={a.link} />
        ))}
      {sources.length ? <SourcesList sources={sources} /> : null}
      {s.trip_response?.log_draft ? <LogTrip trip={s.trip_response.log_draft} /> : null}
      {offers.map((o) => (
        <Pressable
          key={o.label}
          onPress={() => onSend(o.request, { plan: true, anyway: !!o.anyway, from: job.id })}
          accessibilityRole="button"
          style={styles.offer}
        >
          <AppText style={styles.offerText}>{`${serverText('Generate dashboard')}: ${o.label}`}</AppText>
        </Pressable>
      ))}
      {feedback && !s.off_topic ? <FeedbackBar job={job} /> : null}
    </AssistantBlock>
  );
}

/**
 * Under Echo's receipt of "we went" (the after-trip card is closed by then): the log form for that outing. Once a log
 * of that conversation, day and water is saved the button opens it instead, so reopening the chat cannot log the trip
 * twice. A log of that day that names no water may be this trip's or another's: a tap asks which.
 */
function LogTrip({ trip }: { trip: TripLog }) {
  const { t } = useTranslation();
  const posts = useMyPosts();
  const { sure, maybe } = logsOf(posts.data ?? [], trip);
  const open = (id: string) => router.push({ pathname: '/post/[id]', params: { id } });
  const log = () => void logFromPlan(trip.conversation_id, trip);
  if (!posts.data) {
    return (
      <Pressable disabled={!posts.isError} onPress={() => void posts.refetch()} accessibilityRole="button" style={styles.offer}>
        <AppText style={styles.offerText}>{t(posts.isError ? 'common.retry' : 'common.loading')}</AppText>
      </Pressable>
    );
  }
  const press = () => {
    if (sure) return open(sure.id);
    if (!maybe.length) return log();
    dialog(t('echo.maybeLogged'), undefined, [
      ...maybe.map((p, i) => ({
        text: `${t('echo.openLog')}: ${[p.water, p.fished_on, p.species].filter(Boolean).join(' · ')}${maybe.length > 1 ? ` (${i + 1})` : ''}`,
        onPress: () => open(p.id),
      })),
      { text: t('echo.logTrip'), onPress: log },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };
  return (
    <Pressable
      onPress={press}
      accessibilityRole="button"
      style={styles.offer}
    >
      <AppText style={styles.offerText}>{t(sure ? 'echo.tripLogged' : 'echo.logTrip')}</AppText>
    </Pressable>
  );
}

/**
 * A photo of the fish asked about, over the answer; gone when the picture does not load. One from Wikipedia opens its
 * article, and its credit the photo's own page; an answer from before 2026-12-27 has the app's own cut-out, on a light box.
 */
function FishFigure({ fish }: { fish: FishPhoto }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const whole = !!fish.article;
  return (
    <View style={styles.fish}>
      <Pressable
        onPress={() => openLink(fish.article)}
        disabled={!whole}
        accessibilityRole={whole ? 'link' : 'image'}
        accessibilityLabel={fish.article_title || fish.name}
        style={whole ? null : styles.fishBox}
      >
        <Image
          source={serverUrl(fish.url)}
          style={[{ width: '100%', aspectRatio: 1 / fish.aspect }, whole && styles.fishWhole]}
          contentFit={whole ? 'cover' : 'contain'}
          onError={() => setFailed(true)}
        />
      </Pressable>
      <FishName fish={fish} />
      {/* "J. Doe (CC BY 4.0), Wikimedia Commons": the author and the license are owed, the site's name is not */}
      <AppText style={styles.fishCredit} onPress={fish.page ? () => openLink(fish.page) : undefined}>
        {fish.credit.replace(/ \(([^()]+)\), Wikimedia Commons$/, ' · $1')}
      </AppText>
    </View>
  );
}

function FishName({ fish }: { fish: FishPhoto }) {
  const { colors } = useTheme();
  return (
    <AppText style={[styles.fishName, { color: colors.text }]}>
      {fish.name} <AppText style={styles.fishLatin}>{fish.scientific_name}</AppText>
    </AppText>
  );
}

/** Photos of the fish found on the web, two in a row, each over the site it is from; a tap opens its page. */
function FishPhotos({ fish, pictures }: { fish: FishPhoto; pictures: NonNullable<FishPhoto['pictures']> }) {
  const [failed, setFailed] = useState<string[]>([]);
  const shown = pictures.filter((p) => !failed.includes(p.url));
  if (!shown.length) return null;
  return (
    <View style={styles.fishes}>
      <View style={styles.fishRow}>
        {shown.map((p) => (
          <Pressable
            key={p.url}
            onPress={() => openLink(p.page)}
            accessibilityRole="link"
            accessibilityLabel={p.title || fish.name}
            style={{ width: shown.length > 1 ? '48.5%' : '100%' }}
          >
            <Image source={p.url} style={styles.fishCell} contentFit="cover" onError={() => setFailed((f) => [...f, p.url])} />
            <AppText numberOfLines={1} style={styles.fishCredit}>
              {p.source}
            </AppText>
          </Pressable>
        ))}
      </View>
      <FishName fish={fish} />
    </View>
  );
}

/** Something Echo did for the user (echo_tools.py): one line, which opens the plan it started or updated. */
export function DoneAction({ text, link }: { text: string; link?: string }) {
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
      {to ? <ChevronRight size={14} color={colors.ok} strokeWidth={2.6} /> : null}
    </Pressable>
  );
}

/** "Was this helpful?" with 👍 / 👎 and a note (the web app's jobs.js feedbackBar). */
export function FeedbackBar({ job }: { job: Job }) {
  const inEcho = useContext(InEcho);
  const { t } = useTranslation();
  const [rating, setRating] = useState<0 | 1 | -1>(job.feedback?.rating ?? 0);
  const [note, setNote] = useState(job.feedback?.comment ?? '');
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(serverText(job.feedback ? 'Thanks for the feedback' : 'Was this helpful?'));

  const save = async (value: 1 | -1, comment: string) => {
    setRating(value);
    try {
      await plansApi.feedback(job.id, value, comment);
      setLabel(serverText('Thanks for the feedback'));
    } catch (err) {
      setLabel(serverText(`Could not save: ${(err as Error).message}`));
    }
  };
  return (
    <View style={[styles.rateBar, inEcho && styles.rateEcho]}>
      <AppText tone="secondary" style={styles.rateLabel}>
        {label}
      </AppText>
      {([1, -1] as const).map((v) => {
        const on = rating === v;
        return (
          <Pressable
            key={v}
            onPress={() => {
              setOpen(true);
              void save(v, note.trim());
            }}
            accessibilityRole="button"
            accessibilityLabel={serverText(v > 0 ? 'Helpful' : 'Not helpful')}
            accessibilityState={{ selected: on }}
            style={[styles.rateBtn, on && styles.rateOn]}
          >
            <AppText style={styles.rateEmoji}>{v > 0 ? '👍' : '👎'}</AppText>
          </Pressable>
        );
      })}
      {open ? (
        <View style={styles.rateNote}>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={serverText(
              rating < 0 ? 'What was wrong or missing? (e.g. wrong spot, rule looks wrong, too slow)' : 'Anything that was especially useful? (optional)',
            )}
            placeholderTextColor={Skin.grey}
            maxLength={2000}
            multiline
            style={styles.rateInput}
          />
          <Pressable
            onPress={() => {
              if (rating) void save(rating, note.trim());
              setOpen(false);
            }}
            style={styles.rateSend}
          >
            <AppText style={styles.rateSendText}>{t('common.send')}</AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fish: { width: '100%', maxWidth: 320, marginBottom: 14 },
  fishes: { width: '100%', maxWidth: 440, marginBottom: 14 },
  fishRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  fishCell: { width: '100%', aspectRatio: 4 / 3, borderRadius: round(12), backgroundColor: Skin.soft },
  fishWhole: { width: '100%', maxHeight: 360, borderRadius: round(14) },
  fishBox: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: round(14), backgroundColor: '#9fb7b3' },
  fishName: { marginTop: 8, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  fishLatin: { fontSize: 13, fontStyle: 'italic', fontWeight: '400', color: Skin.grey },
  fishCredit: { marginTop: 2, fontSize: 11.5, lineHeight: 16, color: Skin.grey },
  userPictures: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  userPicture: { width: 88, height: 88, borderRadius: round(10) },
  // shell.css .notify-offer / .notify-btn / .notify-sub / .notify-done
  notify: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 10 },
  notifyBtn: { paddingVertical: 9, paddingHorizontal: 14, borderWidth: 1, borderRadius: round(99) },
  notifyText: { fontSize: 13 },
  notifySub: { fontSize: 12, marginTop: 10 },
  notifyDone: { fontSize: 13, marginTop: 10 },
  rateBar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: Skin.line },
  rateEcho: { borderTopWidth: 0, paddingTop: 0 },
  rateLabel: { fontSize: 13 },
  rateBtn: { borderWidth: 1, borderColor: Skin.line, borderRadius: round(20), paddingVertical: 4, paddingHorizontal: 11 },
  rateOn: { backgroundColor: Skin.soft, borderColor: Skin.ink },
  rateEmoji: { fontSize: 15, lineHeight: 20 },
  rateNote: { flexDirection: 'row', gap: 8, width: '100%', alignItems: 'flex-end' },
  rateInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Skin.soft,
    borderWidth: 1,
    borderColor: Skin.line,
    borderRadius: round(10),
    color: Skin.ink,
    fontSize: 13,
    padding: 9,
  },
  rateSend: { backgroundColor: Skin.main, borderRadius: round(9), paddingVertical: 9, paddingHorizontal: 14 },
  rateSendText: { fontWeight: '700', color: Skin.onMain },
  user: { alignSelf: 'flex-end', maxWidth: '78%', borderRadius: round(18), borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 10 },
  userEcho: { maxWidth: '82%', borderRadius: round(17), borderBottomRightRadius: 3, paddingHorizontal: 14, paddingVertical: 10 },
  userTime: { textAlign: 'right', fontSize: 11, lineHeight: 14, color: Skin.onBubble, opacity: 0.7, marginBottom: 3 },
  userText: { fontSize: 15, lineHeight: 23, fontWeight: '600', color: Skin.onBubble },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '88%',
    borderWidth: 1,
    borderRadius: round(18),
    borderBottomLeftRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: Skin.card,
    gap: 6,
  },
  bubbleHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  bubbleTime: { fontSize: 11, lineHeight: 17, fontWeight: '500', color: Skin.grey },
  bubbleWho: { fontSize: 11, lineHeight: 17, letterSpacing: 1.2, fontWeight: '700', textTransform: 'uppercase' },
  stopChat: { paddingVertical: 5, paddingHorizontal: 14, borderWidth: 1, borderColor: Skin.line, borderRadius: round(99) },
  stopChatText: { color: Skin.grey, fontSize: 12, lineHeight: 18 },
  thinking: { gap: 10, alignSelf: 'stretch' },
  thinkingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 12,
    borderWidth: 1,
    borderColor: Skin.line,
    borderRadius: round(14),
    backgroundColor: Skin.card,
  },
  thinkingTitle: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: Skin.ink },
  thinkingTime: { flex: 1, fontSize: 12, lineHeight: 18, color: Skin.grey },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Skin.main },
  steps: { marginLeft: 4, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: Skin.line, gap: 5 },
  step: { fontSize: 13, lineHeight: 20, color: Skin.grey },
  stepNow: { color: Skin.ink, fontWeight: '600' },
  stopPlan: { borderRadius: round(12), backgroundColor: Skin.noSoft, paddingVertical: 8, paddingHorizontal: 13 },
  stopPlanText: { color: Skin.noText, fontSize: 12 },
  progress: { borderRadius: round(24), padding: 23 },
  progressTitle: { flex: 1, color: Skin.ink, fontSize: 17, fontWeight: '800' },
  tasks: { gap: 8, marginVertical: 16 },
  marker: { width: 15, textAlign: 'center', fontSize: 13 },
  task: { fontSize: 13 },
  log: { gap: 3 },
  logLine: { fontSize: 12, lineHeight: 17, color: Skin.grey },
  elapsed: { borderTopWidth: 1, borderTopColor: Skin.line, paddingTop: 12, marginTop: 12, color: Skin.grey, fontSize: 11 },
  question: { fontSize: 15, lineHeight: 24, marginBottom: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 7, padding: 8, borderWidth: 1.5, borderColor: 'transparent' },
  notChosen: { opacity: 0.45 },
  radio: { width: 16, height: 16, borderRadius: round(8), borderWidth: 1, backgroundColor: Skin.soft, alignItems: 'center', justifyContent: 'center' },
  tick: { fontSize: 11, fontWeight: '700', lineHeight: 13 },
  optionText: { flex: 1, fontSize: 14.5, lineHeight: 22 },
  assistant: { gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  stage: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  cands: { gap: 10, marginTop: 4 },
  options: { gap: 2 },
  clarify: { borderWidth: 1, borderColor: Skin.line, borderRadius: round(12), padding: 14, backgroundColor: Skin.card },
  sources: { gap: 6 },
  offer: {
    alignSelf: 'flex-start',
    marginTop: 6,
    borderWidth: 1,
    borderColor: Skin.line,
    backgroundColor: Skin.soft,
    borderRadius: round(10),
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  offerText: { color: Skin.ink, fontSize: 13, lineHeight: 20, fontWeight: '700' },
  done: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 5 },
  doneText: { fontWeight: '600' },
});

/** Catches found while the plan is still being made (pages.js foundReports), the newest first. */
export function FoundReports({ job }: { job: Job }) {
  const reports = (job.state.reports ?? []).slice(-4).reverse();
  if (!reports.length) return null;
  return (
    <View style={found.box}>
      <AppText style={found.title}>{serverText('Reports found so far')}</AppText>
      {reports.map((r, i) => (
        <View key={i} style={found.card}>
          <AppText style={found.meta}>{[r.posted_date, r.location, r.outcome].filter(Boolean).join(' · ')}</AppText>
          {r.technique ? <AppText style={found.text}>{r.technique}</AppText> : null}
          {r.quote ? <AppText style={found.quote}>{`“${r.quote.slice(0, 160)}”`}</AppText> : null}
        </View>
      ))}
    </View>
  );
}

const found = StyleSheet.create({
  box: { gap: 8 },
  title: { fontSize: 12, lineHeight: 18, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', color: Skin.grey },
  card: { gap: 4, paddingVertical: 11, paddingHorizontal: 13, borderWidth: 1, borderColor: Skin.line, borderRadius: round(11), backgroundColor: Skin.card },
  meta: { fontSize: 12, lineHeight: 18, color: Skin.grey },
  text: { fontSize: 14, lineHeight: 21 },
  quote: { fontSize: 13, lineHeight: 20, color: Skin.grey, fontStyle: 'italic' },
});
