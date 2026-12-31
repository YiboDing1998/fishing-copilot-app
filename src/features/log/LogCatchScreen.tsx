import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Camera, Check, Globe, ImagePlus, LocateFixed, Lock, MapPin, Play, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { queryClient } from '@/services/query';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { TextField } from '@/components/ui/text-field';
import { currentLanguage } from '@/i18n';
import { placeOf, watersNear } from '@/services/api/geo';
import { photoUrl, postsApi, type FishGuess, type Moment, type Post, type PostDraft } from '@/services/api/posts';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { momentNumbers, nice } from '../community/post-text';
import { guessMethod, methodLabel, METHODS } from './methods';
import { asUpload, exifPoint, exifTime, localNow } from './picked';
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
  // Set before the request leaves: a second tap on Save in the same moment must not make a second post.
  const sent = useRef(false);
  // Counts the points picked, so names that come back late for an earlier point are dropped.
  const picked = useRef(0);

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
        // Where the time and the place came from was said when the post was made. Only what is changed now is sent
        // again; a new post's "typed now, no photo" must not be written over it.
        setMeta({});
      },
      (err: Error) => setMsg(err.message),
    );
  }, [params.edit]);

  // A new point: its county and state, and the waters near it (a name the angler chose stays).
  const pickPoint = (lat: number, lon: number, from: string) => {
    const n = ++picked.current;
    setPoint({ lat, lon });
    setMeta((m) => ({ ...m, place_from: from }));
    // What is found here replaces the last point's county and state whole (a county found without a state must not
    // keep the old state). When the phone could not be asked, the old ones stay: they are most likely still right
    // (the plan's state), and none at all would be saved otherwise.
    void placeOf(lat, lon).then((p) => {
      if (p && picked.current === n) setPlace(p);
    });
    void watersNear(lat, lon).then((names) => {
      if (picked.current !== n) return;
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
    setBusy(video ? t('log.uploadingVideo') : t('log.looking'));
    try {
      const up = video ? await postsApi.uploadVideo(asUpload(a), params.species ?? '') : await postsApi.uploadPhoto(asUpload(a), params.species ?? '');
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
  // An edit keeps what this form does not show: the plan the post belongs to, and "no catch" on a post made as one on
  // the web (count 0).
  const draft = (): PostDraft => ({
    conversation_id: editing ? (editing.conversation_id ?? '') : (params.conversation_id ?? ''),
    skunk: editing ? editing.count === 0 : false,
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
    ...(Object.keys(meta).length ? { meta } : {}),
  });
  const save = async () => {
    if (sent.current) return;
    sent.current = true;
    setSaving(true);
    setMsg('');
    try {
      const item = editing ? await postsApi.update(editing.id, { ...draft(), count: editing.count ?? 1 }) : await postsApi.create(draft());
      void queryClient.invalidateQueries({ queryKey: ['posts'] });
      void queryClient.invalidateQueries({ queryKey: ['collection'] });
      router.replace({ pathname: '/post/[id]', params: { id: item.id } });
    } catch (err) {
      setMsg((err as Error).message);
      setSaving(false);
      sent.current = false;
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
      <View style={styles.rail}>
        {STEPS.map((label, i) => (
          // One tile per step: the current one is lime, the finished ones ink with a tick.
          <Pressable
            key={label}
            onPress={i < step ? () => go(i) : undefined}
            disabled={i >= step}
            style={[styles.railItem, { backgroundColor: i === step ? Block.lime : i < step ? colors.primary : colors.surface }]}
            accessibilityRole="button"
          >
            <View style={styles.railDot}>
              {i < step ? (
                <Check size={16} color={colors.onPrimary} strokeWidth={3.4} />
              ) : (
                <AppText style={[styles.railNum, { color: i === step ? Block.ink : colors.textSecondary }]}>{i + 1}</AppText>
              )}
            </View>
            {/* Four tiles share the row: "When & where" shrinks to fit rather than being cut off. */}
            <AppText
              variant="tiny"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={{ color: i === step ? Block.ink : i < step ? colors.onPrimary : colors.textSecondary }}
            >
              {label}
            </AppText>
          </Pressable>
        ))}
      </View>
      {/* The focused field scrolls above the keyboard; the step buttons stay under it while typing. */}
      <KeyboardAwareScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" bottomOffset={Spacing.lg}>
        {step === 0 ? (
          <>
            <View style={[styles.stage, { backgroundColor: colors.surface }]}>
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
                    <View style={[styles.tag, { backgroundColor: fish ? Block.lime : Block.ink }]}>
                      <AppText variant="body" style={fish ? styles.ink : styles.white}>
                        {fish ? nice(fish) : `${nice(ai.species)} ?`}
                      </AppText>
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={styles.empty}>
                  <Pressable
                    onPress={() => void add(true)}
                    style={styles.shutter}
                    accessibilityRole="button"
                    accessibilityLabel={t('log.takePhoto')}
                  >
                    <Camera size={32} color={Block.ink} />
                  </Pressable>
                  <AppText tone="secondary" style={styles.center}>
                    {t('log.snap')}
                  </AppText>
                  <Pressable onPress={() => void add(false)} accessibilityRole="button">
                    <AppText variant="body" tone="accent">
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
            {meta.photo_time && meta.photo_time !== 'none' ? (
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
                      style={[styles.thumb, styles.addThumb, { backgroundColor: colors.surface }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('log.takeAnother')}
                    >
                      <Camera size={20} color={colors.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => void add(false)}
                      style={[styles.thumb, styles.addThumb, { backgroundColor: colors.surface }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('log.addFromAlbum')}
                    >
                      <ImagePlus size={20} color={colors.text} />
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : null}
            <AppText variant="h3">{t('log.whatFish')}</AppText>
            {shots.length ? (
              <AppText variant="caption" tone="secondary">
                {ai.fish_visible && ai.species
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
                <LocateFixed size={16} color={colors.text} />
                <AppText variant="small" style={styles.strong}>
                  {t('log.myLocation')}
                </AppText>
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
                style={[styles.priv, { borderColor: exact === v ? colors.text : 'transparent', backgroundColor: colors.surface }]}
              >
                <View style={[styles.privIcon, { backgroundColor: exact === v ? Block.lime : colors.background }]}>
                  {v ? <MapPin size={20} color={exact === v ? Block.ink : colors.text} /> : <Lock size={20} color={exact === v ? Block.ink : colors.text} />}
                </View>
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
            <TextField value={note} onChangeText={setNote} placeholder={t('log.notePh')} multiline maxLength={1000} />
          </>
        ) : null}

        {step === 3 ? (
          <>
            <View style={[styles.review, { backgroundColor: colors.surface }]}>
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
                  style={[styles.segItem, { backgroundColor: visibility === v ? colors.primary : colors.surface }]}
                >
                  {v === 'public' ? (
                    <Globe size={17} color={visibility === v ? colors.onPrimary : colors.text} />
                  ) : (
                    <Lock size={17} color={visibility === v ? colors.onPrimary : colors.text} />
                  )}
                  <AppText variant="body" style={{ color: visibility === v ? colors.onPrimary : colors.text }}>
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
      <View style={[styles.bar, { paddingBottom: insets.bottom + 8, backgroundColor: colors.background }]}>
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
            disabled={!!busy}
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
    <View style={[styles.foundItem, { backgroundColor: ok ? Block.lime : colors.surface }]}>
      <AppText variant="tiny" style={{ color: ok ? Block.ink : colors.textSecondary }}>
        {ok ? '✓ ' : ''}
        {text}
      </AppText>
    </View>
  );
}

function Num({ value, onChange, placeholder, unit }: { value: string; onChange: (v: string) => void; placeholder: string; unit: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.numBox, { backgroundColor: colors.surface, borderColor: colors.text }]}>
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
      <AppText variant="caption" tone="accent" style={styles.strong}>
        {t('log.edit')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  white: { color: '#FFFFFF' },
  ink: { color: Block.ink },
  strong: { fontFamily: Fonts.bold },
  center: { textAlign: 'center' },
  rail: { flexDirection: 'row', gap: 6, paddingHorizontal: Spacing.md, paddingBottom: Spacing.xs },
  railItem: { flex: 1, gap: 2, borderRadius: Radius.lg - 2, paddingHorizontal: 10, paddingVertical: 9 },
  railDot: { height: 20, justifyContent: 'center' },
  railNum: { fontFamily: Fonts.black, fontSize: 16, lineHeight: 20 },
  body: { padding: Spacing.md, gap: Spacing.sm, paddingBottom: Spacing.xl },
  stage: { height: 300, borderRadius: Radius.xxl, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.lg },
  shutter: { width: 84, height: 84, borderRadius: Radius.xxl, borderWidth: 2.5, borderColor: Block.ink, backgroundColor: Block.lime, alignItems: 'center', justifyContent: 'center' },
  play: { position: 'absolute', alignSelf: 'center', top: '42%', backgroundColor: Block.ink, borderRadius: Radius.lg, padding: 12 },
  drop: { position: 'absolute', top: 10, right: 10, backgroundColor: Block.ink, borderRadius: Radius.sm + 2, padding: 7 },
  tag: { position: 'absolute', left: 12, bottom: 12, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 7 },
  busy: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: Block.ink, alignItems: 'center' },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  foundItem: { borderRadius: Radius.sm - 2, paddingHorizontal: 10, paddingVertical: 5 },
  thumbs: { flexDirection: 'row', gap: 8 },
  thumb: { width: 58, height: 58, borderRadius: Radius.lg - 2, overflow: 'hidden', borderWidth: 2.5 },
  addThumb: { alignItems: 'center', justifyContent: 'center', borderColor: 'transparent' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  locate: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radius.md - 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  priv: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, borderWidth: 2.5, borderRadius: Radius.xl - 2, padding: Spacing.sm + 2 },
  privIcon: { width: 42, height: 42, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  size: { flexDirection: 'row', gap: Spacing.sm },
  numBox: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 52, borderWidth: 2, borderRadius: Radius.lg, paddingHorizontal: 14 },
  numInput: { flex: 1, minWidth: 0, paddingVertical: 12, fontSize: 16, fontFamily: Fonts.bold },
  review: { borderRadius: Radius.xl, overflow: 'hidden' },
  reviewPhoto: { height: 160 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderTopWidth: 1,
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
    minHeight: 50,
    borderRadius: Radius.lg - 2,
  },
  bar: { paddingHorizontal: Spacing.md, paddingTop: 10, gap: 6 },
  barRow: { flexDirection: 'row', gap: Spacing.sm },
});
