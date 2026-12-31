import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import {
  FishingHook,
  Camera,
  Clock,
  Fish,
  Globe,
  Image as ImageIcon,
  LocateFixed,
  Lock,
  MapPin,
  Mic,
  NotebookPen,
  Play,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { queryClient } from '@/services/query';
import { needsAccount, showError } from '@/components/app/show-error';
import { useVoiceInput } from '@/components/app/voice-input';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { dialog } from '@/components/ui/dialog';
import { FormInput } from '@/components/ui/form-input';
import { NavHeader } from '@/components/ui/nav-header';
import { currentLanguage } from '@/i18n';
import type { Learning } from '@/services/api/catch-records';
import { placeOf, watersNear } from '@/services/api/geo';
import { photoUrl, postsApi, type FishGuess, type Moment, type Post, type PostDraft } from '@/services/api/posts';
import type { QuotaStop } from '@/services/api/quota';
import { Backdrop, Skin, Spacing, useTheme, round } from '@/theme';
import { Tag } from '../community/CatchTag';
import { Numbers, PostText } from '../community/PostText';
import { momentNumbers, nice } from '../community/post-text';
import { COMMUNITY_OPEN } from '../community/open';
import { Field, Hint, Num, Pick, Segments } from './fields';
import { guessMethod, methodLabel, METHODS, type MethodKind } from './methods';
import { uploadFile } from '@/services/upload-file';
import { exifPoint, exifTime, localNow } from './picked';
import { PhotoStage } from './PhotoStage';
import { TellBox } from './TellBox';
import { PinMap, type PinMapHandle } from './PinMap';
import { TimeField } from './TimeField';

/** Photos (and one video) a post can carry, as the server allows. */
const MAX_PHOTOS = 4;
/** Characters of the note the server keeps. */
const NOTE_MAX = 3000;
type Shot = { id: string; uri: string; video?: boolean; duration?: number };
type Params = {
  conversation_id?: string;
  plan_job_id?: string;
  water?: string;
  species?: string;
  date?: string;
  lat?: string;
  lon?: string;
  state?: string;
  rig?: string;
  edit?: string;
  /** '1': a day with no fish (the web app's skunk log, owner 12/10). */
  skunk?: string;
};

function startTime(day?: string) {
  const now = localNow();
  return day && day !== now.slice(0, 10) ? `${day}T08:00` : now;
}

/**
 * Log a catch, one step at a time (the web app's posts_compose.js + posts_steps.js): 1 the photo and what fish it is,
 * 2 when and where (time and point from the photo when it has them) and whether the exact spot is shared, 3 size and
 * gear, 4 review with the conditions of that hour, then Just me / Share to community. Also edits a saved post.
 * A day with no fish is logged the same way (owner 12/30): no fish to name, the photo is optional, no size.
 */
export function LogCatchScreen() {
  const params = useLocalSearchParams<Params>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pin = useRef<PinMapHandle>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const planId = params.edit ? editing?.plan_job_id : params.plan_job_id;
  const tripDay = params.edit ? editing?.fished_on : params.date;
  const tripWater = params.edit ? editing?.water : params.water;
  const fromTrip = !!(planId || params.date || params.conversation_id);
  const [step, setStep] = useState(0);
  const [skunk, setSkunk] = useState(params.skunk === '1');
  const [shots, setShots] = useState<Shot[]>([]);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState('');
  const [ai, setAi] = useState<FishGuess>({});
  const [species, setSpecies] = useState(params.species ?? '');
  const [typed, setTyped] = useState('');
  const [caughtAt, setCaughtAt] = useState(startTime(params.date));
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(
    params.lat && params.lon ? { lat: Number(params.lat), lon: Number(params.lon) } : null,
  );
  const [water, setWater] = useState(params.water ?? '');
  const [waterTyped, setWaterTyped] = useState(!!params.water);
  const [nearby, setNearby] = useState<string[]>([]);
  const [place, setPlace] = useState({ county: '', state: params.state ?? '' });
  const [exact, setExact] = useState(false);
  const [length, setLength] = useState('');
  const [weight, setWeight] = useState('');
  const [method, setMethod] = useState(guessMethod(params.rig));
  const [rig, setRig] = useState(params.rig ?? '');
  const [note, setNote] = useState('');
  const [visibility, setVisibility] = useState<Post['visibility']>('private');
  // The server shows a public catch to others at once, so while the community is closed a catch can only be private.
  // One that is public already keeps its choice: it can be taken back.
  const canShare = COMMUNITY_OPEN || editing?.visibility === 'public';
  const [meta, setMeta] = useState<Record<string, string>>({
    time_from: params.date ? 'plan' : 'now',
    place_from: params.lat ? 'plan' : '',
    photo_time: 'none',
    photo_place: 'none',
  });
  const [moment, setMoment] = useState<Moment | null>(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [clientId] = useState(() => Crypto.randomUUID());
  // The allowance is used up: the photo is in, the angler names the fish.
  const [noGuess, setNoGuess] = useState<QuotaStop | null>(null);
  const [words, setWords] = useState('');
  const [kept, setKept] = useState<Learning['kept']>(null);
  const voice = useVoiceInput('catch', (said) => setWords((old) => [old.trim(), said].filter(Boolean).join(' ')));

  // Editing: the same steps, filled in from the saved post.
  useEffect(() => {
    if (!params.edit) return;
    postsApi.get(params.edit).then(
      (p) => {
        setEditing(p);
        setSkunk(!p.count);
        setShots(p.photos.map((ph) => ({ id: ph.id, uri: photoUrl(ph, !!ph.video) ?? '', video: ph.video, duration: ph.duration })));
        setSpecies(p.species ?? '');
        setAi(p.species_ai ?? {});
        setCaughtAt(p.caught_at || `${p.fished_on}T08:00`);
        setPoint(p.lat != null && p.lon != null ? { lat: p.lat, lon: p.lon } : null);
        setWater(p.water ?? '');
        setWaterTyped(true);
        setPlace({ county: p.county ?? '', state: p.state ?? '' });
        setExact(!!p.exact);
        setLength(p.length_in ? String(p.length_in) : '');
        setWeight(p.weight_lb ? String(p.weight_lb) : '');
        setMethod(p.method ?? '');
        setRig(p.rig ?? '');
        setNote(p.note ?? '');
        setVisibility(p.visibility);
      },
      (err: Error) => setMsg(err.message),
    );
  }, [params.edit]);

  // A new point: its county and state, and the waters near it (a name the angler chose stays).
  const pickPoint = (lat: number, lon: number, from: string) => {
    setPoint({ lat, lon });
    setMeta((m) => ({ ...m, place_from: from }));
    void placeOf(lat, lon).then((p) => setPlace((old) => ({ county: p.county || old.county, state: p.state || old.state })));
    void watersNear(lat, lon).then((names) => {
      setNearby(names);
      if (names.length && !waterTyped) setWater(names[0]);
    });
  };
  const locate = async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return setMsg(t('log.noLocation'));
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    pin.current?.put(pos.coords.latitude, pos.coords.longitude);
    pickPoint(pos.coords.latitude, pos.coords.longitude, 'device');
  };

  // A photo/video is evidence for a selected trip. Its metadata or a fresh camera fix may describe a different trip.
  const add = async (fromCamera: boolean) => {
    if (shots.length >= MAX_PHOTOS) return;
    const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
    if (!perm.granted) return setMsg(t('log.noCamera'));
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images', 'videos'], exif: true, quality: 0.85, videoMaxDuration: 180 };
    const r = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    const video = a.type === 'video';
    if (video && shots.some((s) => s.video)) return setMsg(t('log.oneVideo'));
    setMsg('');
    const identify = !skunk && !ai.species; // once is enough: every look uses the allowance; no fish to name on a day without one
    setBusy(video ? t('log.uploadingVideo') : t(identify ? 'log.looking' : 'log.uploading'));
    try {
      const file = await uploadFile(a);
      const up = video ? await postsApi.uploadVideo(file, params.species ?? '', identify) : await postsApi.uploadPhoto(file, params.species ?? '', identify);
      setNoGuess(up.quota ?? null);
      const first = !shots.length && !editing;
      const uri = video ? (photoUrl({ id: up.id, width: 1, height: 1, video: true }, true) ?? a.uri) : a.uri;
      setShots((all) => [...all, { id: up.id, uri, video, duration: up.duration }]);
      setShown(shots.length);
      if (up.guess?.fish_visible && !ai.species) setAi(up.guess);
      if (first) {
        const time = video ? (up.meta?.time ?? '').slice(0, 16) : exifTime(a.exif);
        const at = video ? (up.meta?.lat != null && up.meta?.lon != null ? { lat: up.meta.lat, lon: up.meta.lon } : null) : exifPoint(a.exif);
        setMeta((m) => ({ ...m, photo_time: time ? 'yes' : 'no', photo_place: at ? 'yes' : 'no' }));
        if (fromTrip) return;
        if (time) {
          setCaughtAt(time);
          setMeta((m) => ({ ...m, time_from: 'photo' }));
        } else if (fromCamera) {
          setCaughtAt(localNow());
          setMeta((m) => ({ ...m, time_from: 'camera' }));
        }
        if (at) pickPoint(at.lat, at.lon, 'photo');
        else if (fromCamera) void locate().catch(() => undefined);
      }
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy('');
    }
  };
  const removeShot = (i: number) => {
    const s = shots[i];
    const next = shots.filter((_, k) => k !== i);
    setShots(next);
    setShown(Math.max(0, Math.min(shown, next.length - 1)));
    if (!next.length) setAi({});
    // A photo uploaded in this session and not yet in a post is deleted now; a saved one goes when the edit is saved.
    if (!editing?.photos.some((p) => p.id === s.id)) postsApi.deletePhoto(s.id).catch(() => undefined);
  };

  // A saved log of a plan: its day and its water can be corrected. The server keeps the plan while they still fit it and
  // drops it otherwise, and saves the log either way (catch_plan.check_edit), so the screen says so and refuses nothing.
  const linked = !!(params.edit && planId);
  const movedDay = linked && !!tripDay && caughtAt.slice(0, 10) !== tripDay;
  const movedWater = linked && !!tripWater && water.trim() !== tripWater.trim();

  const fish = species || typed;
  const draft = (): PostDraft => ({
    conversation_id: editing?.conversation_id ?? params.conversation_id ?? '',
    plan_job_id: planId || undefined,
    skunk,
    photo_ids: shots.map((s) => s.id),
    species: fish.trim(),
    species_ai: ai,
    rig: rig.trim(),
    method: method.replace(/:$/, ''),
    lat: point?.lat ?? null,
    lon: point?.lon ?? null,
    water: water.trim(),
    county: place.county,
    state: place.state,
    visibility,
    exact,
    note: note.trim(),
    fished_on: caughtAt.slice(0, 10),
    // no catch: the day and the fish that was fished for, no hour and no size (the web app's posts_compose.js)
    caught_at: skunk ? '' : caughtAt,
    length_in: skunk ? '' : length,
    weight_lb: skunk ? '' : weight,
    meta,
  });
  const save = async () => {
    if (submitting.current || (params.edit && !editing)) return;
    submitting.current = true;
    setSaving(true);
    setMsg('');
    try {
      const item = editing
        ? await postsApi.update(editing.id, { ...draft(), count: skunk ? 0 : Math.max(1, editing.count || 1) })
        : await postsApi.create({
            ...draft(),
            client_id: clientId,
            tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
            learning: { transcript: words.trim(), kept },
          });
      void queryClient.invalidateQueries({ queryKey: ['posts'] });
      void queryClient.invalidateQueries({ queryKey: ['collection'] });
      router.replace({ pathname: '/post/[id]', params: { id: item.id } });
      // saved, and no longer a log of that plan: said once, on the saved log
      if (editing?.plan_job_id && !item.plan_job_id) dialog(t('log.unlinkedTitle'), t('log.unlinked'));
    } catch (err) {
      if (needsAccount(err)) showError(err);
      else setMsg((err as Error).message);
      submitting.current = false;
      setSaving(false);
    }
  };

  const STEPS = [t('log.stepPhoto'), t('log.stepWhere'), t('log.stepCatch'), t('log.stepReview')];
  const problem = (k: number) =>
    k !== 0 ? '' : !shots.length ? (busy ? t('log.stillUploading') : skunk ? '' : t('log.needPhoto')) : skunk || fish.trim() ? '' : t('log.needFish');
  const go = (k: number) => {
    for (let i = step; i < k; i++) {
      const p = problem(i);
      if (p) return setMsg(p);
    }
    setMsg('');
    setStep(k);
    if (k === 3 && point) {
      setMoment(null);
      postsApi.conditions({ lat: point.lat, lon: point.lon, time: caughtAt, water }).then(setMoment, () => setMoment({}));
    }
  };

  const names = [...new Set([ai.species, ...(ai.alternatives ?? []), params.species, species].filter(Boolean) as string[])];
  const current = shots[shown];
  const size = [length && `${length} in`, weight && `${weight} lb`].filter(Boolean).join(' · ');
  // as a saved post reads on its photo (CatchTag)
  const noCatch = fish.trim() ? t('posts.noSpecies', { species: nice(fish) }) : t('posts.noCatch');
  const gear = [methodLabel(method.replace(/:$/, '')), rig].filter(Boolean).join(' · ');
  const [kind, name] = method.split(':');
  const zh = currentLanguage() === 'zh';

  return (
    <Backdrop style={[styles.root]}>
      <NavHeader large title={editing ? t('log.editTitle') : t('log.title')} subtitle={t('log.stepOf', { n: step + 1, total: STEPS.length })} />
      {/* The steps as the web app's .ps-rail: a bar over each, the number and the name; done steps can be reopened. */}
      <View style={styles.rail}>
        {STEPS.map((label, i) => {
          const on = i === step;
          const done = i < step;
          return (
            <Pressable key={label} onPress={done ? () => go(i) : undefined} disabled={!done} style={styles.railItem} accessibilityRole="button">
              <View style={[styles.railBar, { backgroundColor: on ? colors.accent : done ? Skin.ink : Skin.soft }]} />
              <View style={styles.railRow}>
                <View style={[styles.railDot, { backgroundColor: on ? colors.accent : done ? Skin.soft : Skin.soft }]}>
                  <AppText style={[styles.railNum, { color: on ? Skin.onMain : done ? Skin.ink : colors.textSecondary }]}>{done ? '✓' : i + 1}</AppText>
                </View>
                <AppText
                  numberOfLines={1}
                  style={[styles.railText, { color: on ? colors.text : done ? Skin.ink : colors.textSecondary, fontWeight: on ? '700' : '400' }]}
                >
                  {label}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
      {/* The focused field scrolls above the keyboard; the step buttons stay under it while typing. */}
      <KeyboardAwareScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        bottomOffset={Spacing.lg}
      >
        {step === 0 ? (
          <>
            <Segments
              options={[
                ['catch', t('log.caught')],
                ['skunk', t('posts.noCatch')],
              ]}
              value={skunk ? 'skunk' : 'catch'}
              onPick={(v) => setSkunk(v === 'skunk')}
            />
            <PhotoStage busy={busy} hint={t(skunk ? 'log.snapWater' : 'log.snap')} album={t('log.fromAlbum')} onPick={(camera) => void add(camera)}>
              {current ? (
                <>
                  <Image source={current.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {current.video ? (
                    <View style={styles.play}>
                      <Play size={22} color="#fff" fill="#fff" />
                    </View>
                  ) : null}
                  <Pressable onPress={() => removeShot(shown)} style={styles.drop} accessibilityRole="button" accessibilityLabel={t('log.removePhoto')}>
                    <X size={18} color="#fff" />
                  </Pressable>
                  {skunk ? (
                    <Tag look="none" name={noCatch} />
                  ) : fish ? (
                    <Tag name={nice(fish)} />
                  ) : ai.species ? (
                    <Tag look="guess" name={`${nice(ai.species)} ?`} />
                  ) : null}
                </>
              ) : null}
            </PhotoStage>
            {meta.photo_time !== 'none' && fromTrip ? (
              <Hint>{t('log.keptTrip')}</Hint>
            ) : meta.photo_time !== 'none' ? (
              <View style={styles.found}>
                <Found
                  icon={Clock}
                  ok={meta.time_from === 'photo'}
                  text={t(meta.time_from === 'photo' ? 'log.timeFromPhoto' : meta.time_from === 'camera' ? 'log.justTaken' : 'log.noPhotoTime')}
                />
                <Found
                  icon={MapPin}
                  ok={meta.place_from === 'photo'}
                  text={t(meta.place_from === 'photo' ? 'log.placeFromPhoto' : meta.place_from === 'device' ? 'log.phonePlace' : 'log.noPhotoPlace')}
                />
              </View>
            ) : null}
            {shots.length ? (
              <View style={styles.thumbs}>
                {shots.map((s, i) => (
                  <Pressable
                    key={s.id}
                    onPress={() => setShown(i)}
                    style={[styles.thumb, { borderColor: i === shown ? colors.text : 'transparent' }]}
                    accessibilityRole="button"
                  >
                    <Image source={s.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
                  </Pressable>
                ))}
                {shots.length < MAX_PHOTOS ? (
                  <>
                    <Pressable
                      onPress={() => void add(true)}
                      style={[styles.thumb, styles.addThumb, { borderColor: colors.border }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('log.takeAnother')}
                    >
                      <Camera size={20} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() => void add(false)}
                      style={[styles.thumb, styles.addThumb, { borderColor: colors.border }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('log.addFromAlbum')}
                    >
                      <ImageIcon size={20} color={colors.textSecondary} />
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : null}
            {/* No catch: the fish that was fished for, as the web app's short form asks; it may stay empty. */}
            <View style={[styles.confirm, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText style={styles.confirmTitle}>{t(skunk ? 'log.fishingFor' : 'log.whatFish')}</AppText>
              {shots.length && !skunk ? (
                <AppText tone="secondary" style={styles.guess}>
                  {noGuess
                    ? t(`log.noGuess.${noGuess}`)
                    : ai.fish_visible && ai.species
                      ? t('log.looksLike', { species: nice(ai.species) })
                      : ai.fish_visible === false
                        ? t('log.noFishSeen')
                        : t('log.notRecognised')}
                </AppText>
              ) : null}
              {names.length ? (
                <View style={styles.chips}>
                  {names.map((n) => (
                    <Pick
                      key={n}
                      lime
                      label={nice(n)}
                      small={n === ai.species && ai.confidence ? `${Math.round(ai.confidence * 100)}%` : undefined}
                      on={n.toLowerCase() === species.toLowerCase()}
                      onPress={() => {
                        setSpecies(n);
                        setTyped('');
                      }}
                    />
                  ))}
                </View>
              ) : null}
              <FormInput
                pill
                value={typed}
                onChangeText={(v) => {
                  setTyped(v);
                  setSpecies('');
                }}
                placeholder={t(skunk ? 'log.typeTarget' : 'log.typeFish')}
              />
            </View>
          </>
        ) : null}

        {step === 1 ? (
          <View>
            <Field first label={t('log.when')}>
              <TimeField
                value={caughtAt}
                onChange={(v) => {
                  setMsg('');
                  setCaughtAt(v);
                  setMeta((m) => ({ ...m, time_from: 'typed' }));
                }}
              />
              {movedDay ? <Hint>{t('log.mayUnlink')}</Hint> : null}
            </Field>
            <Field label={t('log.where')}>
              <View style={[styles.map, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                <PinMap
                  ref={pin}
                  point={point}
                  start={point ? { ...point, delta: 0.02 } : { lat: 47.6, lon: -122.33, delta: 0.6 }}
                  onPick={(lat, lon) => pickPoint(lat, lon, 'map')}
                />
                <Pressable onPress={() => void locate().catch(() => setMsg(t('log.noLocation')))} style={styles.locate} accessibilityRole="button">
                  <LocateFixed size={16} color="#fff" />
                  <AppText style={styles.locateText}>{t('log.myLocation')}</AppText>
                </Pressable>
              </View>
              <View style={styles.water}>
                <FormInput
                  value={water}
                  editable={!planId || !tripWater || !!params.edit}
                  onChangeText={(v) => {
                    setWater(v);
                    setWaterTyped(!!v.trim());
                  }}
                  placeholder={t('log.waterPh')}
                  style={styles.flex}
                />
                {place.county || place.state ? <Hint>{[place.county, place.state].filter(Boolean).join(', ')}</Hint> : null}
                {movedWater ? <Hint>{t('log.mayUnlink')}</Hint> : null}
              </View>
              {nearby.length && (params.edit || !(planId && tripWater)) ? (
                <View style={styles.chips}>
                  {nearby.map((n) => (
                    <Pick
                      key={n}
                      label={n}
                      on={n === water}
                      onPress={() => {
                        setWater(n);
                        setWaterTyped(true);
                      }}
                    />
                  ))}
                </View>
              ) : null}
            </Field>
            {canShare ? (
              <Field label={t('log.privacy')}>
                {([false, true] as const).map((v) => {
                  const Icon = v ? MapPin : Lock;
                  return (
                    <Pressable
                      key={String(v)}
                      onPress={() => setExact(v)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: exact === v }}
                      style={[
                        styles.priv,
                        exact === v
                          ? { borderColor: colors.accent, backgroundColor: colors.accentSoft }
                          : { borderColor: colors.border, backgroundColor: colors.surface },
                      ]}
                    >
                      <View style={[styles.privIcon, { backgroundColor: exact === v ? colors.accentSoft : colors.iconTile }]}>
                        <Icon size={22} color={exact === v ? colors.accentText : colors.textSecondary} />
                      </View>
                      <View style={styles.flex}>
                        <AppText style={styles.privName}>{t(v ? 'log.exactSpot' : 'log.secretSpot')}</AppText>
                        <Hint>{t(v ? 'log.exactSpotSub' : 'log.secretSpotSub')}</Hint>
                      </View>
                    </Pressable>
                  );
                })}
              </Field>
            ) : null}
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            {skunk ? null : (
              <Field first label={t('log.size')}>
                <View style={styles.size}>
                  <Num value={length} onChange={setLength} placeholder={t('log.length')} unit="in" />
                  <Num value={weight} onChange={setWeight} placeholder={t('log.weight')} unit="lb" />
                </View>
              </Field>
            )}
            {editing ? null : (
              <Field first={skunk} label={t('tell.title')}>
                <TellBox words={words} onWords={setWords} kept={kept} onKept={setKept} voice={voice} />
              </Field>
            )}
            <Field first={skunk && !!editing} label={t('log.gear')}>
              <Segments
                options={METHODS.map((m) => [m.kind, zh ? m.zh : m.en])}
                value={(kind as MethodKind) || ''}
                onPick={(v) => setMethod(kind === v ? '' : `${v}:`)}
              />
              {METHODS.find((m) => m.kind === kind) ? (
                <View style={styles.chips}>
                  {METHODS.find((m) => m.kind === kind)?.items.map(([en, cn]) => (
                    <Pick key={en} label={zh ? cn : en} on={name === en} onPress={() => setMethod(`${kind}:${name === en ? '' : en}`)} />
                  ))}
                </View>
              ) : null}
              <FormInput value={rig} onChangeText={setRig} placeholder={t('log.rigPh')} multiline style={styles.rig} />
            </Field>
            <Field label={t('log.line')}>
              <FormInput value={note} onChangeText={setNote} placeholder={t('log.notePh')} multiline maxLength={NOTE_MAX} style={styles.note} />
              {note.length > NOTE_MAX - 500 ? (
                <AppText tone="secondary" style={styles.noteCount}>
                  {note.length} / {NOTE_MAX}
                </AppText>
              ) : null}
            </Field>
          </View>
        ) : null}

        {step === 3 ? (
          <>
            <View style={[styles.review, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText tone="secondary" style={styles.reviewHead}>
                {t(canShare ? 'log.preview' : 'log.previewMine')}
              </AppText>
              {shots[0] ? <Image source={shots[0].uri} style={styles.reviewPhoto} contentFit="cover" /> : null}
              <View style={styles.previewText}>
                <PostText
                  post={{
                    species: fish.trim(),
                    count: skunk ? 0 : 1,
                    note: note.trim(),
                    method: method.replace(/:$/, ''),
                    rig: rig.trim(),
                    conditions: {},
                    fished_on: caughtAt.slice(0, 10),
                    caught_at: skunk ? '' : caughtAt,
                    county: place.county,
                    state: place.state,
                    water: water.trim(),
                    length_in: skunk ? null : Number(length) || null,
                    weight_lb: skunk ? null : Number(weight) || null,
                    approximate: canShare && !exact,
                  }}
                />
              </View>
              <View style={styles.cond}>
                <AppText style={styles.condTitle}>{t('log.conditionsThen')}</AppText>
                {!point ? (
                  <Hint>{t('log.conditionsNeed')}</Hint>
                ) : !moment ? (
                  <Hint>{t('log.conditionsLooking')}</Hint>
                ) : momentNumbers(moment).length ? (
                  <Numbers nums={momentNumbers(moment)} />
                ) : (
                  <Hint>{t('log.conditionsLater')}</Hint>
                )}
                {point && moment ? <Hint>{t('log.conditionsKept')}</Hint> : null}
              </View>
              <View style={[styles.edit, { borderTopColor: colors.border }]}>
                <AppText tone="secondary" style={styles.reviewHead}>
                  {t('log.check')}
                </AppText>
                <Row
                  icon={Fish}
                  label={t('log.catch')}
                  value={skunk ? noCatch : [nice(fish), size].filter(Boolean).join(' · ')}
                  onEdit={() => go(skunk ? 0 : 2)}
                />
                <Row
                  icon={Clock}
                  label={t('log.when')}
                  value={new Date(`${caughtAt}:00`).toLocaleString(
                    t('common.locale'),
                    skunk ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
                  )}
                  onEdit={() => go(1)}
                />
                <Row
                  icon={MapPin}
                  label={t('log.where')}
                  value={[water, [place.county, place.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
                  onEdit={() => go(1)}
                />
                {canShare ? (
                  <Row icon={exact ? Globe : Lock} label={t('log.spotPrivacy')} value={t(exact ? 'log.exactShared' : 'log.secretShort')} onEdit={() => go(1)} />
                ) : null}
                {gear ? <Row icon={FishingHook} label={t('log.gear')} value={gear} onEdit={() => go(2)} /> : null}
                {words ? <Row icon={Mic} label={t('tell.title')} value={cut(words)} onEdit={() => go(2)} /> : null}
                {note ? <Row icon={NotebookPen} label={t('log.line')} value={cut(note)} onEdit={() => go(2)} /> : null}
              </View>
            </View>
            {canShare ? (
              <Segments
                options={[
                  ['private', t('log.justMe')],
                  ['public', t('log.shareCommunity')],
                ]}
                value={visibility}
                onPick={setVisibility}
              />
            ) : null}
            <Hint>{visibility !== 'public' ? t('log.whoPrivate') : t(exact ? 'log.whoPublicExact' : 'log.whoPublic')}</Hint>
            {movedDay || movedWater ? <Hint>{t('log.mayUnlink')}</Hint> : null}
          </>
        ) : null}
      </KeyboardAwareScrollView>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 14, backgroundColor: Skin.dock }]}>
        <View style={styles.barRow}>
          <Pressable onPress={() => (step ? go(step - 1) : router.back())} accessibilityRole="button" style={[styles.back, { borderColor: colors.border }]}>
            <AppText style={styles.backText}>{step ? t('log.back') : t('common.cancel')}</AppText>
          </Pressable>
          <Button
            label={step < STEPS.length - 1 ? t('log.next') : editing ? t('log.saveChanges') : t(skunk ? 'common.save' : 'log.save')}
            onPress={() => (step < STEPS.length - 1 ? go(step + 1) : void save())}
            loading={saving}
            disabled={!!busy || !!voice.bar || (!!params.edit && !editing)}
            style={styles.next}
          />
        </View>
        {msg ? <AppText style={[styles.msg, { color: colors.badText }]}>{msg}</AppText> : null}
      </View>
    </Backdrop>
  );
}

const cut = (text: string) => (text.length > 60 ? `${text.slice(0, 60)}…` : text);

function Found({ icon: Icon, ok, text }: { icon: LucideIcon; ok: boolean; text: string }) {
  const { colors } = useTheme();
  const color = ok ? colors.accentText : colors.text;
  return (
    <View style={[styles.foundItem, { backgroundColor: colors.surfaceRaised }]}>
      <Icon size={15} color={color} />
      <AppText style={[styles.foundText, { color }]}>{text}</AppText>
    </View>
  );
}

function Row({ icon: Icon, label, value, onEdit }: { icon: LucideIcon; label: string; value: string; onEdit: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onEdit} style={[styles.row, { borderBottomColor: colors.divider }]} accessibilityRole="button">
      <Icon size={20} color={colors.accentText} />
      <View style={styles.flex}>
        <AppText tone="secondary" style={styles.rowLabel}>
          {label}
        </AppText>
        <AppText style={styles.rowValue}>{value || t('log.notSet')}</AppText>
      </View>
      <AppText tone="accent" style={styles.rowEdit}>
        {t('log.edit')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  rail: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 18 },
  railItem: { flex: 1, minWidth: 0 },
  railBar: { height: 4, borderRadius: 4, marginBottom: 8 },
  railRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  railDot: { width: 20, height: 20, borderRadius: round(10), alignItems: 'center', justifyContent: 'center' },
  railNum: { fontSize: 11, fontWeight: '700' },
  railText: { fontSize: 12.5, flexShrink: 1 },
  body: { paddingHorizontal: 16, gap: 10, paddingBottom: Spacing.xl },
  play: { position: 'absolute', alignSelf: 'center', top: '43%', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: round(24), padding: 12 },
  drop: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: round(18),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,19,20,0.72)',
  },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  foundItem: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: round(999), paddingHorizontal: 10, paddingVertical: 5 },
  foundText: { fontSize: 12.5, lineHeight: 18 },
  thumbs: { flexDirection: 'row', gap: 8 },
  thumb: { width: 56, height: 56, borderRadius: round(10), overflow: 'hidden', borderWidth: 2 },
  addThumb: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed' },
  confirm: { marginTop: 8, padding: 14, borderWidth: 1, borderRadius: round(16), gap: 10 },
  confirmTitle: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  guess: { fontSize: 13, lineHeight: 20, marginTop: -6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  map: { height: 200, borderWidth: 1, borderRadius: round(14), overflow: 'hidden' },
  locate: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: round(999),
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'rgba(11,19,20,0.85)',
  },
  locateText: { fontSize: 13, lineHeight: 19, fontWeight: '600', color: '#FFFFFF' },
  water: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  priv: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: round(14), paddingVertical: 12, paddingHorizontal: 14 },
  privIcon: { width: 40, height: 40, borderRadius: round(12), alignItems: 'center', justifyContent: 'center' },
  privName: { fontSize: 15, lineHeight: 22, fontWeight: '700' },
  size: { flexDirection: 'row', gap: 8 },
  rig: { minHeight: 66 },
  note: { minHeight: 162 },
  noteCount: { fontSize: 12, textAlign: 'right' },
  review: { borderRadius: round(18), borderWidth: 1, overflow: 'hidden' },
  reviewHead: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 8, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  reviewPhoto: { height: 260 },
  previewText: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  edit: { borderTopWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  rowLabel: { fontSize: 12, lineHeight: 18 },
  rowValue: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  rowEdit: { fontSize: 12.5 },
  cond: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 16, gap: 10 },
  condTitle: { fontSize: 14, lineHeight: 21, fontWeight: '700' },
  bar: { paddingHorizontal: 20, paddingTop: 12, gap: 8 },
  barRow: { flexDirection: 'row', gap: 10 },
  back: { minHeight: 50, justifyContent: 'center', borderWidth: 1, borderRadius: round(12), paddingHorizontal: 18 },
  backText: { fontSize: 15, fontWeight: '600' },
  next: { flex: 1, minHeight: 50, borderRadius: round(12) },
  msg: { fontSize: 13, lineHeight: 19 },
});
