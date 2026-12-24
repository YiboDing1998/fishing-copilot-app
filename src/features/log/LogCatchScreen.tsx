import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { Camera, Globe, ImagePlus, LocateFixed, Lock, MapPin, Play, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { queryClient } from '@/services/query';
import { needsAccount, showError } from '@/components/app/show-error';
import { useVoiceInput } from '@/components/app/voice-input';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { TextField } from '@/components/ui/text-field';
import { currentLanguage } from '@/i18n';
import type { Learning } from '@/services/api/catch-records';
import { placeOf, watersNear } from '@/services/api/geo';
import { photoUrl, postsApi, type FishGuess, type Moment, type Post, type PostDraft } from '@/services/api/posts';
import type { QuotaStop } from '@/services/api/quota';
import { Radius, Spacing, useTheme } from '@/theme';
import { momentNumbers, nice } from '../community/post-text';
import { guessMethod, methodLabel, METHODS } from './methods';
import { uploadFile } from '@/services/upload-file';
import { exifPoint, exifTime, localNow } from './picked';
import { TellBox } from './TellBox';
import { PinMap, type PinMapHandle } from './PinMap';
import { TimeField } from './TimeField';

/** Photos (and one video) a post can carry, as the server allows. */
const MAX_PHOTOS = 4;
type Shot = { id: string; uri: string; video?: boolean; duration?: number };
type Params = {
  conversation_id?: string;
  water?: string;
  species?: string;
  date?: string;
  lat?: string;
  lon?: string;
  state?: string;
  rig?: string;
  edit?: string;
};

function startTime(day?: string) {
  const now = localNow();
  return day && day !== now.slice(0, 10) ? `${day}T08:00` : now;
}

/**
 * Log a catch, one step at a time (the web app's posts_compose.js + posts_steps.js): 1 the photo and what fish it is,
 * 2 when and where (time and point from the photo when it has them) and whether the exact spot is shared, 3 size and
 * gear, 4 review with the conditions of that hour, then Just me / Share to community. Also edits a saved post.
 */
export function LogCatchScreen() {
  const params = useLocalSearchParams<Params>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pin = useRef<PinMapHandle>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const [step, setStep] = useState(0);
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
  const [meta, setMeta] = useState<Record<string, string>>({
    time_from: params.date && params.date !== localNow().slice(0, 10) ? 'plan' : 'now',
    place_from: params.lat ? 'plan' : '',
    photo_time: 'none',
    photo_place: 'none',
  });
  const [moment, setMoment] = useState<Moment | null>(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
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

  // A photo or a video in: the first one's time and place fill the next step; the model's fish is only offered.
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
    const identify = !ai.species; // once is enough: every look uses the allowance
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

  const fish = species || typed;
  const draft = (): PostDraft => ({
    conversation_id: params.conversation_id ?? '',
    skunk: false,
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
    caught_at: caughtAt,
    length_in: length,
    weight_lb: weight,
    meta,
  });
  const save = async () => {
    setSaving(true);
    setMsg('');
    try {
      const item = editing
        ? await postsApi.update(editing.id, { ...draft(), count: Math.max(1, editing.count || 1) })
        : await postsApi.create({
            ...draft(),
            client_id: clientId,
            tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
            learning: { transcript: words.trim(), kept },
          });
      void queryClient.invalidateQueries({ queryKey: ['posts'] });
      void queryClient.invalidateQueries({ queryKey: ['collection'] });
      router.replace({ pathname: '/post/[id]', params: { id: item.id } });
    } catch (err) {
      if (needsAccount(err)) showError(err);
      else setMsg((err as Error).message);
      setSaving(false);
    }
  };

  const STEPS = [t('log.stepPhoto'), t('log.stepWhere'), t('log.stepCatch'), t('log.stepReview')];
  const problem = (k: number) =>
    k === 0 ? (!shots.length ? (busy ? t('log.stillUploading') : t('log.needPhoto')) : fish.trim() ? '' : t('log.needFish')) : '';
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
  const gear = [methodLabel(method.replace(/:$/, '')), rig].filter(Boolean).join(' · ');
  const [kind, name] = method.split(':');

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <NavHeader title={editing ? t('log.editTitle') : t('log.title')} subtitle={t('log.stepOf', { n: step + 1, total: STEPS.length })} />
      {/* The steps as the web app's .ps-rail: a bar over each, the number and the name; done steps can be reopened. */}
      <View style={styles.rail}>
        {STEPS.map((label, i) => {
          const on = i === step;
          const done = i < step;
          return (
            <Pressable key={label} onPress={done ? () => go(i) : undefined} disabled={!done} style={styles.railItem} accessibilityRole="button">
              <View style={[styles.railBar, { backgroundColor: on ? colors.accent : done ? '#6F9A4C' : '#233633' }]} />
              <View style={styles.railRow}>
                <View style={[styles.railDot, { backgroundColor: on ? colors.accent : done ? '#2C4423' : '#1B2B29' }]}>
                  <AppText style={[styles.railNum, { color: on ? '#14220F' : done ? '#B5EA79' : colors.textSecondary }]}>{i + 1}</AppText>
                </View>
                <AppText
                  numberOfLines={1}
                  style={[styles.railText, { color: on ? colors.text : done ? '#C9DCC0' : colors.textSecondary, fontWeight: on ? '700' : '400' }]}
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
            <View style={[styles.stage, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {current ? (
                <>
                  <Image source={current.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
                  {current.video ? (
                    <View style={styles.play}>
                      <Play size={22} color="#fff" fill="#fff" />
                    </View>
                  ) : null}
                  <Pressable onPress={() => removeShot(shown)} style={styles.drop} accessibilityRole="button" accessibilityLabel={t('log.removePhoto')}>
                    <X size={16} color="#fff" />
                  </Pressable>
                  {fish || ai.species ? (
                    <View style={[styles.tag, { backgroundColor: fish ? colors.accent : 'rgba(0,0,0,0.55)' }]}>
                      <AppText variant="caption" tone={fish ? 'onAccent' : 'default'} style={fish ? undefined : styles.white}>
                        {fish ? nice(fish) : `${nice(ai.species)} ?`}
                      </AppText>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={styles.empty}>
                  <Pressable
                    onPress={() => void add(true)}
                    style={[styles.shutter, { borderColor: colors.accent }]}
                    accessibilityRole="button"
                    accessibilityLabel={t('log.takePhoto')}
                  >
                    <Camera size={30} color={colors.accentText} />
                  </Pressable>
                  <AppText tone="secondary" style={styles.center}>
                    {t('log.snap')}
                  </AppText>
                  <Pressable onPress={() => void add(false)} accessibilityRole="button">
                    <AppText variant="caption" tone="accent">
                      {t('log.fromAlbum')}
                    </AppText>
                  </Pressable>
                </View>
              )}
              {busy ? (
                <View style={styles.busy}>
                  <AppText variant="caption" style={styles.white}>
                    {busy}
                  </AppText>
                </View>
              ) : null}
            </View>
            {meta.photo_time !== 'none' ? (
              <View style={styles.found}>
                <Found
                  ok={meta.time_from === 'photo'}
                  text={t(meta.time_from === 'photo' ? 'log.timeFromPhoto' : meta.time_from === 'camera' ? 'log.justTaken' : 'log.noPhotoTime')}
                />
                <Found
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
                    style={[styles.thumb, { borderColor: i === shown ? colors.accent : 'transparent' }]}
                    accessibilityRole="button"
                  >
                    <Image source={s.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
                  </Pressable>
                ))}
                {shots.length < MAX_PHOTOS ? (
                  <>
                    <Pressable
                      onPress={() => void add(true)}
                      style={[styles.thumb, styles.addThumb, { backgroundColor: colors.surface }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('log.takeAnother')}
                    >
                      <Camera size={18} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() => void add(false)}
                      style={[styles.thumb, styles.addThumb, { backgroundColor: colors.surface }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('log.addFromAlbum')}
                    >
                      <ImagePlus size={18} color={colors.textSecondary} />
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : null}
            <AppText variant="h3">{t('log.whatFish')}</AppText>
            {shots.length ? (
              <AppText variant="caption" tone="secondary">
                {noGuess
                  ? t(`log.noGuess.${noGuess}`)
                  : ai.fish_visible && ai.species
                    ? t('log.looksLike', { species: nice(ai.species) })
                    : ai.fish_visible === false
                      ? t('log.noFishSeen')
                      : t('log.notRecognised')}
              </AppText>
            ) : null}
            <View style={styles.chips}>
              {names.map((n) => (
                <Chip
                  key={n}
                  label={`${nice(n)}${n === ai.species && ai.confidence ? ` ${Math.round(ai.confidence * 100)}%` : ''}`}
                  selected={n.toLowerCase() === species.toLowerCase()}
                  onPress={() => {
                    setSpecies(n);
                    setTyped('');
                  }}
                />
              ))}
            </View>
            <TextField
              value={typed}
              onChangeText={(v) => {
                setTyped(v);
                setSpecies('');
              }}
              placeholder={t('log.typeFish')}
            />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Label text={t('log.when')} />
            <TimeField
              value={caughtAt}
              onChange={(v) => {
                setCaughtAt(v);
                setMeta((m) => ({ ...m, time_from: 'typed' }));
              }}
            />
            <Label text={t('log.where')} />
            <View>
              <PinMap
                ref={pin}
                point={point}
                start={point ? { ...point, delta: 0.02 } : { lat: 47.6, lon: -122.33, delta: 0.6 }}
                onPick={(lat, lon) => pickPoint(lat, lon, 'map')}
              />
              <Pressable
                onPress={() => void locate().catch(() => setMsg(t('log.noLocation')))}
                style={[styles.locate, { backgroundColor: colors.surface }]}
                accessibilityRole="button"
              >
                <LocateFixed size={15} color={colors.text} />
                <AppText variant="small">{t('log.myLocation')}</AppText>
              </Pressable>
            </View>
            <TextField
              value={water}
              onChangeText={(v) => {
                setWater(v);
                setWaterTyped(!!v.trim());
              }}
              placeholder={t('log.waterPh')}
            />
            {place.county || place.state ? (
              <AppText variant="small" tone="secondary">
                {[place.county, place.state].filter(Boolean).join(', ')}
              </AppText>
            ) : null}
            {nearby.length ? (
              <View style={styles.chips}>
                {nearby.map((n) => (
                  <Chip
                    key={n}
                    label={n}
                    selected={n === water}
                    onPress={() => {
                      setWater(n);
                      setWaterTyped(true);
                    }}
                  />
                ))}
              </View>
            ) : null}
            <Label text={t('log.privacy')} />
            {([false, true] as const).map((v) => (
              <Pressable
                key={String(v)}
                onPress={() => setExact(v)}
                accessibilityRole="radio"
                accessibilityState={{ selected: exact === v }}
                style={[styles.priv, { borderColor: exact === v ? colors.accent : colors.border, backgroundColor: colors.surface }]}
              >
                {v ? <MapPin size={20} color={colors.accentText} /> : <Lock size={20} color={colors.accentText} />}
                <View style={styles.flex}>
                  <AppText variant="body">{t(v ? 'log.exactSpot' : 'log.secretSpot')}</AppText>
                  <AppText variant="small" tone="secondary">
                    {t(v ? 'log.exactSpotSub' : 'log.secretSpotSub')}
                  </AppText>
                </View>
              </Pressable>
            ))}
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Label text={t('log.size')} />
            <View style={styles.size}>
              <Num value={length} onChange={setLength} placeholder={t('log.length')} unit="in" />
              <Num value={weight} onChange={setWeight} placeholder={t('log.weight')} unit="lb" />
            </View>
            {editing ? null : (
              <>
                <Label text={t('tell.title')} />
                <TellBox words={words} onWords={setWords} kept={kept} onKept={setKept} voice={voice} />
              </>
            )}
            <Label text={t('log.gear')} />
            <View style={styles.chips}>
              {METHODS.map((m) => (
                <Chip
                  key={m.kind}
                  label={currentLanguage() === 'zh' ? m.zh : m.en}
                  selected={kind === m.kind}
                  onPress={() => setMethod(kind === m.kind ? '' : `${m.kind}:`)}
                />
              ))}
            </View>
            {METHODS.find((m) => m.kind === kind) ? (
              <View style={styles.chips}>
                {METHODS.find((m) => m.kind === kind)?.items.map(([en, zh]) => (
                  <Chip
                    key={en}
                    label={currentLanguage() === 'zh' ? zh : en}
                    selected={name === en}
                    onPress={() => setMethod(`${kind}:${name === en ? '' : en}`)}
                  />
                ))}
              </View>
            ) : null}
            <TextField value={rig} onChangeText={setRig} placeholder={t('log.rigPh')} multiline />
            <Label text={t('log.line')} />
            <TextField value={note} onChangeText={setNote} placeholder={t('log.notePh')} multiline maxLength={3000} />
          </>
        ) : null}

        {step === 3 ? (
          <>
            <View style={[styles.review, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {shots[0] ? <Image source={shots[0].uri} style={styles.reviewPhoto} contentFit="cover" /> : null}
              <Row label={t('log.catch')} value={[nice(fish), size].filter(Boolean).join(' · ')} onEdit={() => go(2)} />
              <Row
                label={t('log.when')}
                value={new Date(`${caughtAt}:00`).toLocaleString(t('common.locale'), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                onEdit={() => go(1)}
              />
              <Row
                label={t('log.where')}
                value={[water, [place.county, place.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
                onEdit={() => go(1)}
              />
              <Row label={t('log.privacy')} value={t(exact ? 'log.exactShared' : 'log.secretShort')} onEdit={() => go(1)} />
              {gear ? <Row label={t('log.gear')} value={gear} onEdit={() => go(2)} /> : null}
              {words ? <Row label={t('tell.title')} value={words} onEdit={() => go(2)} /> : null}
              {note ? <Row label={t('log.line')} value={note} onEdit={() => go(2)} /> : null}
              <View style={styles.cond}>
                <AppText variant="h3">{t('log.conditionsThen')}</AppText>
                {!point ? (
                  <AppText variant="small" tone="secondary">
                    {t('log.conditionsNeed')}
                  </AppText>
                ) : !moment ? (
                  <AppText variant="small" tone="secondary">
                    {t('log.conditionsLooking')}
                  </AppText>
                ) : momentNumbers(moment).length ? (
                  <View style={styles.nums}>
                    {momentNumbers(moment).map(([label, value]) => (
                      <View key={label} style={[styles.num, { backgroundColor: colors.surfaceRaised }]}>
                        <AppText variant="tiny" tone="secondary">
                          {label}
                        </AppText>
                        <AppText variant="caption">{value}</AppText>
                      </View>
                    ))}
                  </View>
                ) : (
                  <AppText variant="small" tone="secondary">
                    {t('log.conditionsLater')}
                  </AppText>
                )}
              </View>
            </View>
            <View style={styles.seg}>
              {(['private', 'public'] as const).map((v) => (
                <Pressable
                  key={v}
                  onPress={() => setVisibility(v)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: visibility === v }}
                  style={[styles.segItem, { backgroundColor: visibility === v ? colors.accent : colors.surface, borderColor: colors.border }]}
                >
                  {v === 'public' ? (
                    <Globe size={16} color={visibility === v ? colors.onAccent : colors.text} />
                  ) : (
                    <Lock size={16} color={visibility === v ? colors.onAccent : colors.text} />
                  )}
                  <AppText variant="caption" tone={visibility === v ? 'onAccent' : 'default'}>
                    {t(v === 'public' ? 'log.shareCommunity' : 'log.justMe')}
                  </AppText>
                </Pressable>
              ))}
            </View>
            <AppText variant="small" tone="secondary">
              {visibility === 'public' ? t(exact ? 'log.whoPublicExact' : 'log.whoPublic') : t('log.whoPrivate')}
            </AppText>
          </>
        ) : null}
      </KeyboardAwareScrollView>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 8, borderTopColor: colors.divider, backgroundColor: colors.background }]}>
        {msg ? (
          <AppText variant="small" tone="bad">
            {msg}
          </AppText>
        ) : null}
        <View style={styles.barRow}>
          <Button
            variant="secondary"
            label={step ? t('log.back') : t('common.cancel')}
            onPress={() => (step ? go(step - 1) : router.back())}
            style={styles.flex}
          />
          <Button
            label={step < STEPS.length - 1 ? t('log.next') : editing ? t('log.saveChanges') : t('log.save')}
            onPress={() => (step < STEPS.length - 1 ? go(step + 1) : void save())}
            loading={saving}
            disabled={!!busy || !!voice.bar}
            style={styles.flex}
          />
        </View>
      </View>
    </View>
  );
}

function Label({ text }: { text: string }) {
  return (
    <AppText variant="kicker" tone="secondary">
      {text}
    </AppText>
  );
}

function Found({ ok, text }: { ok: boolean; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.foundItem, { backgroundColor: ok ? colors.accentSoft : colors.surface }]}>
      <AppText variant="tiny" tone={ok ? 'accent' : 'secondary'}>
        {ok ? '✓ ' : ''}
        {text}
      </AppText>
    </View>
  );
}

function Num({ value, onChange, placeholder, unit }: { value: string; onChange: (v: string) => void; placeholder: string; unit: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.numBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <TextInput
        value={value}
        onChangeText={(v) => onChange(v.replace(/[^0-9.]/g, ''))}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType="decimal-pad"
        style={[styles.numInput, { color: colors.text }]}
      />
      <AppText variant="caption" tone="secondary">
        {unit}
      </AppText>
    </View>
  );
}

function Row({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onEdit} style={[styles.row, { borderTopColor: colors.divider }]} accessibilityRole="button">
      <View style={styles.flex}>
        <AppText variant="tiny" tone="secondary">
          {label}
        </AppText>
        <AppText variant="body">{value || t('log.notSet')}</AppText>
      </View>
      <AppText variant="small" tone="accent">
        {t('log.edit')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  white: { color: '#fff' },
  center: { textAlign: 'center' },
  rail: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 18 },
  railItem: { flex: 1, minWidth: 0 },
  railBar: { height: 4, borderRadius: 4, marginBottom: 8 },
  railRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  railDot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  railNum: { fontSize: 11, fontWeight: '700' },
  railText: { fontSize: 12.5, flexShrink: 1 },
  body: { padding: Spacing.md, gap: Spacing.sm, paddingBottom: Spacing.xl },
  stage: { height: 300, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.lg },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  play: { position: 'absolute', alignSelf: 'center', top: '42%', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24, padding: 12 },
  drop: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 14, padding: 6 },
  tag: { position: 'absolute', left: 12, bottom: 12, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  busy: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center' },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  foundItem: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  thumbs: { flexDirection: 'row', gap: 8 },
  thumb: { width: 56, height: 56, borderRadius: Radius.md, overflow: 'hidden', borderWidth: 2 },
  addThumb: { alignItems: 'center', justifyContent: 'center', borderColor: 'transparent' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  locate: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  priv: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 1.5, borderRadius: Radius.lg, padding: Spacing.sm + 4 },
  size: { flexDirection: 'row', gap: Spacing.sm },
  numBox: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: 12 },
  numInput: { flex: 1, paddingVertical: 12, fontSize: 15 },
  review: { borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  reviewPhoto: { height: 160 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cond: { padding: Spacing.md, gap: Spacing.sm },
  nums: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  num: { borderRadius: Radius.md, paddingHorizontal: 10, paddingVertical: 6, gap: 2 },
  seg: { flexDirection: 'row', gap: Spacing.sm },
  segItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingVertical: 10,
  },
  bar: { paddingHorizontal: Spacing.md, paddingTop: 10, gap: 6, borderTopWidth: StyleSheet.hairlineWidth },
  barRow: { flexDirection: 'row', gap: Spacing.sm },
});
