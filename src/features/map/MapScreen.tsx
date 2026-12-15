import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { Layers as LayersIcon, LocateFixed, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Sheet } from '@/components/ui/sheet';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { CONTOUR_CELL, CONTOURS_ZOOM, cellsIn, mapApi, PLACE_CELL, PLACES_ZOOM, zoomOf, type Contour, type Place } from '@/services/api/map';
import { photoUrl } from '@/services/api/posts';
import { useFeed, useMyPosts, useRefreshOnFocus } from '@/services/queries';
import { watchesApi } from '@/services/api/watches';
import { prefs } from '@/storage';
import { Radius, Spacing, useTheme } from '@/theme';
import { dayLabel, postTitle } from '../community/post-text';
import { MapCanvas } from './MapCanvas';
import { MapSearch, type Found } from './MapSearch';
import { BASES, DEFAULT_LAYERS, LAYERS, PIN, SEATTLE, type BaseMap, type CanvasHandle, type Layers, type MySpot, type Pick, type Region } from './map-types';

const SAVED = 'map.layers';
// One empty list for hidden layers, so the memoized map canvas sees the same props and keeps its markers.
const NONE: never[] = [];

function savedState(): { base: BaseMap; layers: Layers } {
  try {
    const raw = JSON.parse(prefs.get(SAVED) ?? '{}') as { base?: BaseMap; layers?: Partial<Layers> };
    return { base: raw.base && BASES.includes(raw.base) ? raw.base : 'streets', layers: { ...DEFAULT_LAYERS, ...raw.layers } };
  } catch {
    return { base: 'streets', layers: DEFAULT_LAYERS };
  }
}

/** Map: my followed spots, catches (mine and others'), boat launches, fishing spots, depth contours, NOAA chart. */
export function MapScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const canvas = useRef<CanvasHandle>(null);
  const [{ base, layers }, setState] = useState(savedState);
  const [panel, setPanel] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [contours, setContours] = useState<Contour[]>([]);
  const [zoom, setZoom] = useState(zoomOf(SEATTLE.longitudeDelta));
  const [pick, setPick] = useState<Pick | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [center, setCenter] = useState({ lat: SEATTLE.latitude, lon: SEATTLE.longitude });
  const [noLocation, setNoLocation] = useState<'ask' | 'refused' | null>(null);
  // Cells already asked for: the server caches them, so each is fetched once per visit.
  const asked = useRef(new Set<string>());

  const save = (next: { base: BaseMap; layers: Layers }) => {
    setState(next);
    prefs.set(SAVED, JSON.stringify(next));
  };

  const locate = useCallback(async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setNoLocation('refused');
      return;
    }
    setNoLocation(null);
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    canvas.current?.goTo(pos.coords.latitude, pos.coords.longitude, 0.35);
  }, []);

  // The layers come from the phone's cache, so the pins are there the moment the map opens; each visit refreshes them.
  // Unchanged data keeps the same arrays (TanStack's structural sharing), so the map does not redraw its pins.
  const watches = useQuery({ queryKey: ['watches'], queryFn: watchesApi.list });
  const feed = useFeed('national');
  const myPosts = useMyPosts();
  useRefreshOnFocus(watches.refetch);
  useRefreshOnFocus(feed.refetch);
  useRefreshOnFocus(myPosts.refetch);
  const spots = useMemo<MySpot[]>(
    () =>
      (watches.data ?? [])
        .filter((w) => w.point)
        .map((w) => ({
          id: w.id,
          conversation_id: w.conversation_id,
          lat: (w.point as [number, number])[0],
          lon: (w.point as [number, number])[1],
          title: w.trip.waterbody || w.trip.location || '',
          sub: [w.trip.species, w.primary].filter(Boolean).join(' · '),
          summary: w.summary,
        })),
    [watches.data],
  );
  const posts = useMemo(() => (feed.data?.posts ?? NONE).filter((p) => !p.mine), [feed.data]);
  const mine = myPosts.data ?? NONE;
  // Opened from a post's "See on the map": fly to it (the web app's FishingMap.focus).
  const focus = useLocalSearchParams<{ lat?: string; lon?: string }>();
  useEffect(() => {
    if (focus.lat && focus.lon) setTimeout(() => canvas.current?.goTo(Number(focus.lat), Number(focus.lon), 0.08), 300);
  }, [focus.lat, focus.lon]);
  useEffect(() => {
    if (focus.lat) return;
    // Start where the angler is when location is already allowed; ask only from the button or the note.
    Location.getForegroundPermissionsAsync()
      .then((perm) => {
        setNoLocation(perm.granted ? null : perm.canAskAgain ? 'ask' : 'refused');
        return perm.granted ? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }) : null;
      })
      .then((pos) => pos && canvas.current?.goTo(pos.coords.latitude, pos.coords.longitude, 0.35))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRegion = useCallback((r: Region) => {
    const z = zoomOf(r.longitudeDelta);
    setZoom(z);
    setCenter({ lat: r.latitude, lon: r.longitude });
    const b = {
      south: r.latitude - r.latitudeDelta / 2,
      north: r.latitude + r.latitudeDelta / 2,
      west: r.longitude - r.longitudeDelta / 2,
      east: r.longitude + r.longitudeDelta / 2,
    };
    if (z >= PLACES_ZOOM)
      for (const [s, w] of cellsIn(b, PLACE_CELL)) {
        const key = `p:${s},${w}`;
        if (asked.current.has(key)) continue;
        asked.current.add(key);
        mapApi.places(s, w).then(
          (items) => setPlaces((all) => [...all, ...items]),
          () => asked.current.delete(key),
        );
      }
    if (z >= CONTOURS_ZOOM)
      for (const [s, w] of cellsIn(b, CONTOUR_CELL, 30)) {
        const key = `c:${s},${w}`;
        if (asked.current.has(key)) continue;
        asked.current.add(key);
        mapApi.contours(s, w).then(
          (items) => setContours((all) => [...all, ...items]),
          () => asked.current.delete(key),
        );
      }
  }, []);

  const hint =
    zoom < PLACES_ZOOM && (layers.launches || layers.spots) ? t('map.zoomPlaces') : zoom < CONTOURS_ZOOM && layers.contours ? t('map.zoomContours') : '';

  return (
    <View style={styles.root}>
      {/* The map ends at the tab bar, as in the web app (its zoom and find-me buttons stay visible above it) */}
      <View style={[styles.mapBox, { bottom: tabSpace }]}>
        <MapCanvas
          ref={canvas}
          initial={SEATTLE}
          base={base}
          layers={layers}
          places={zoom >= PLACES_ZOOM ? places : NONE}
          contours={zoom >= CONTOURS_ZOOM ? contours : NONE}
          spots={spots}
          posts={posts}
          mine={mine}
          onRegion={onRegion}
          onPick={setPick}
        />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 12 }}>
        <MapSearch
          near={center}
          onPick={(f) => {
            canvas.current?.goTo(f.lat, f.lon, 0.12);
            setFound(f);
          }}
        />
      </View>
      <View style={[styles.tools, { top: insets.top + Spacing.sm }]}>
        <RoundButton label={t('map.layers')} onPress={() => setPanel(true)}>
          <LayersIcon size={20} color={colors.text} />
        </RoundButton>
      </View>
      {/* On the web Mapbox's own find-me and zoom buttons sit bottom right (MapCanvas.web.tsx), as in the web app. */}
      {Platform.OS !== 'web' ? (
        <View style={[styles.tools, { bottom: tabSpace + Spacing.md }]}>
          <RoundButton label={t('map.locate')} onPress={() => void locate()}>
            <LocateFixed size={20} color={colors.text} />
          </RoundButton>
        </View>
      ) : null}
      {hint ? (
        <View style={[styles.hint, { top: insets.top + Spacing.sm, backgroundColor: colors.overlay }]}>
          <AppText variant="small" style={styles.white}>
            {hint}
          </AppText>
        </View>
      ) : null}
      {/* Location off: a note under the search bar (map.js locationNote, shell.css .map-locnote) */}
      {noLocation && !pick ? (
        <View style={[styles.locNote, { top: insets.top + 66, borderColor: '#2a403c' }]}>
          <View style={styles.locRow}>
            <LocateFixed size={20} color={colors.accent} />
            <AppText style={styles.locText}>{t(noLocation === 'refused' ? 'map.locationRefused' : 'map.locationNote')}</AppText>
          </View>
          <View style={[styles.locRow, styles.locActions]}>
            <Pressable onPress={() => void locate()} style={[styles.locGo, { backgroundColor: colors.accent }]} accessibilityRole="button">
              <AppText style={styles.locGoText}>{t('map.turnOnLocation')}</AppText>
            </Pressable>
            <Pressable onPress={() => setNoLocation(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
              <X size={16} color={colors.muted} />
            </Pressable>
          </View>
        </View>
      ) : null}
      {pick ? <PickCard pick={pick} onClose={() => setPick(null)} /> : null}
      {found && !pick ? (
        <View style={[styles.card, { bottom: tabSpace, backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.flex}>
            <AppText variant="h3" numberOfLines={1}>
              {found.name}
            </AppText>
            {found.where ? (
              <AppText variant="small" tone="secondary" numberOfLines={1}>
                {found.where}
              </AppText>
            ) : null}
          </View>
          <Pressable onPress={() => setFound(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <X size={18} color={colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}

      <Sheet visible={panel} title={t('map.title')} onClose={() => setPanel(false)}>
        <AppText variant="h3">{t('map.base')}</AppText>
        <View style={styles.bases}>
          {BASES.map((k) => (
            <Pressable
              key={k}
              onPress={() => save({ base: k, layers })}
              style={[styles.base, { borderColor: base === k ? colors.accent : colors.border, backgroundColor: colors.surface }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: base === k }}
            >
              <AppText variant="caption" tone={base === k ? 'accent' : 'default'}>
                {t(`map.bases.${k}`)}
              </AppText>
            </Pressable>
          ))}
        </View>
        <AppText variant="h3">{t('map.layerList')}</AppText>
        {LAYERS.map((k) => (
          <View key={k} style={styles.layer}>
            <View style={[styles.swatch, { backgroundColor: SWATCH[k] }]} />
            <AppText variant="body" style={styles.flex}>
              {t(`map.layer.${k}`)}
            </AppText>
            <Switch
              value={layers[k]}
              onValueChange={(v) => save({ base, layers: { ...layers, [k]: v } })}
              trackColor={{ true: colors.accent, false: colors.border }}
              accessibilityLabel={t(`map.layer.${k}`)}
            />
          </View>
        ))}
      </Sheet>
    </View>
  );
}

const SWATCH: Record<keyof Layers, string> = {
  contours: PIN.contour,
  launches: PIN.launch,
  spots: PIN.spot,
  chart: '#7A6440',
  mine: PIN.mine,
  mycatches: PIN.mycatch,
  catches: PIN.catch,
};

function RoundButton({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.round, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {children}
    </Pressable>
  );
}

/** What was tapped: a catch (photo, title, by, when, note), one of my spots, or a launch / fishing spot. */
function PickCard({ pick, onClose }: { pick: Pick; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tabSpace = useTabBarSpace();
  let title = '';
  let by = '';
  let note = '';
  let photo: string | undefined;
  let action: { label: string; go: () => void } | null = null;
  if (pick.kind === 'post') {
    const p = pick.post;
    title = postTitle(p);
    by = `${p.mine ? t('map.myCatch') : p.author} · ${dayLabel(p.fished_on)}`;
    note = p.note ?? '';
    photo = p.photos[0] ? photoUrl(p.photos[0], true) : undefined;
    action = { label: t('map.seePost'), go: () => router.push({ pathname: '/post/[id]', params: { id: p.id } }) };
  } else if (pick.kind === 'spot') {
    const s = pick.spot;
    title = s.title;
    by = [t('map.layer.mine'), s.sub].filter(Boolean).join(' · ');
    note = s.summary;
    action = { label: t('map.openPlan'), go: () => router.push({ pathname: '/spot/[id]', params: { id: s.conversation_id } }) };
  } else {
    const p = pick.place;
    title = t(`map.place.${p.kind}`);
    by = p.name;
  }
  return (
    <View style={[styles.card, styles.pick, { bottom: tabSpace, backgroundColor: colors.surface, borderColor: colors.border }]}>
      {photo ? <Image source={photo} style={styles.photo} contentFit="cover" /> : null}
      <View style={styles.flex}>
        <AppText variant="h3" numberOfLines={2}>
          {title}
        </AppText>
        {by ? (
          <AppText variant="small" tone="secondary" numberOfLines={1}>
            {by}
          </AppText>
        ) : null}
        {note ? (
          <AppText variant="caption" numberOfLines={2}>
            {note}
          </AppText>
        ) : null}
        {action ? (
          <Pressable onPress={action.go} accessibilityRole="link" style={styles.action}>
            <AppText variant="caption" tone="accent">
              {action.label} ›
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
        <X size={18} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  mapBox: { position: 'absolute', top: 0, left: 0, right: 0 },
  flex: { flex: 1, gap: 2 },
  white: { color: '#fff' },
  tools: { position: 'absolute', right: Spacing.md, gap: Spacing.sm },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  hint: { position: 'absolute', alignSelf: 'center', borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  card: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  locNote: {
    position: 'absolute',
    left: 12,
    right: 12,
    maxWidth: 460,
    alignSelf: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: 'rgba(15,25,24,.96)',
    boxShadow: '0 10px 30px rgba(0,0,0,.4)',
  },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locText: { flex: 1, fontSize: 13, lineHeight: 19 },
  locActions: { paddingLeft: 30, justifyContent: 'space-between' },
  locGo: { borderRadius: 10, paddingVertical: 7, paddingHorizontal: 14 },
  locGoText: { fontSize: 13.5, fontWeight: '700', color: '#14220f' },
  pick: { alignItems: 'flex-start' },
  photo: { width: 72, height: 72, borderRadius: Radius.md },
  action: { marginTop: 4 },
  go: { borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  bases: { flexDirection: 'row', gap: Spacing.sm },
  base: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: Radius.md, borderWidth: 1.5 },
  layer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 4 },
  swatch: { width: 14, height: 14, borderRadius: 4 },
});
