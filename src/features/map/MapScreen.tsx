import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { ChevronRight, Layers as LayersIcon, LocateFixed, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Sheet } from '@/components/ui/sheet';
import { ToolButton } from '@/components/ui/tool-button';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { CONTOUR_CELL, CONTOURS_ZOOM, cellsIn, mapApi, PLACE_CELL, PLACES_ZOOM, zoomOf, type Contour, type Place } from '@/services/api/map';
import { photoUrl } from '@/services/api/posts';
import { useFeed, useMyPosts, useRefreshOnFocus } from '@/services/queries';
import { watchesApi } from '@/services/api/watches';
import { prefs } from '@/storage';
import { Block, Radius, Spacing, useTheme } from '@/theme';
import { dayLabel, postTitle } from '../community/post-text';
import { MapCanvas } from './MapCanvas';
import { BASES, DEFAULT_LAYERS, LAYERS, PIN, SEATTLE, type BaseMap, type CanvasHandle, type Layers, type MySpot, type Pick, type Region } from './map-types';

const SAVED = 'map.layers';
const MAP_POSTS = 100;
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
  const [noLocation, setNoLocation] = useState(false);
  // Cells already asked for: the server caches them, so each is fetched once per visit.
  const asked = useRef(new Set<string>());

  const save = (next: { base: BaseMap; layers: Layers }) => {
    setState(next);
    prefs.set(SAVED, JSON.stringify(next));
  };

  const locate = useCallback(async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setNoLocation(true);
      return;
    }
    setNoLocation(false);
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
  // The catches layer is the Everyone feed, which comes a page at a time: the map reads on past the community tab's
  // first page, up to MAP_POSTS posts. That covers the newest catches while the community is small; when it no longer
  // does, the map needs its own request for the area in view.
  const loaded = feed.data?.posts.length ?? 0;
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = feed;
  useEffect(() => {
    if (layers.catches && hasNextPage && !isFetching && !isFetchNextPageError && loaded < MAP_POSTS) void fetchNextPage();
  }, [layers.catches, hasNextPage, isFetching, isFetchNextPageError, loaded, fetchNextPage]);
  const mine = myPosts.data ?? NONE;
  useEffect(() => {
    // Start where the angler is when location is already allowed; ask only from the button or the note.
    Location.getForegroundPermissionsAsync()
      .then((perm) => {
        setNoLocation(!perm.granted);
        return perm.granted ? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }) : null;
      })
      .then((pos) => pos && canvas.current?.goTo(pos.coords.latitude, pos.coords.longitude, 0.35))
      .catch(() => undefined);
  }, []);

  const onRegion = useCallback((r: Region) => {
    const z = zoomOf(r.longitudeDelta);
    setZoom(z);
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
      <View style={[styles.tools, { top: insets.top + Spacing.sm }]}>
        <ToolButton outlined label={t('map.layers')} onPress={() => setPanel(true)}>
          <LayersIcon size={21} color={colors.text} />
        </ToolButton>
        <ToolButton outlined label={t('map.locate')} onPress={() => void locate()}>
          <LocateFixed size={21} color={colors.text} />
        </ToolButton>
      </View>
      {hint ? (
        <View style={[styles.hint, { top: insets.top + Spacing.sm }]}>
          <AppText variant="caption" style={styles.white}>
            {hint}
          </AppText>
        </View>
      ) : null}
      {noLocation && !pick ? (
        <View style={[styles.card, { bottom: tabSpace, backgroundColor: colors.surface, borderColor: colors.text }]}>
          <AppText variant="caption" style={styles.flex}>
            {t('map.locationNote')}
          </AppText>
          <Pressable onPress={() => void locate()} style={[styles.go, { backgroundColor: colors.primary }]} accessibilityRole="button">
            <AppText variant="body" style={{ color: colors.onPrimary }}>
              {t('map.turnOn')}
            </AppText>
          </Pressable>
          <Pressable onPress={() => setNoLocation(false)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <X size={18} color={colors.text} />
          </Pressable>
        </View>
      ) : null}
      {pick ? <PickCard pick={pick} onClose={() => setPick(null)} /> : null}

      <Sheet visible={panel} title={t('map.title')} onClose={() => setPanel(false)}>
        <AppText variant="h3">{t('map.base')}</AppText>
        <View style={styles.bases}>
          {BASES.map((k) => (
            <Pressable
              key={k}
              onPress={() => save({ base: k, layers })}
              style={[styles.base, { backgroundColor: base === k ? colors.primary : colors.surface }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: base === k }}
            >
              <AppText variant="body" style={{ color: base === k ? colors.onPrimary : colors.text }}>
                {t(`map.bases.${k}`)}
              </AppText>
            </Pressable>
          ))}
        </View>
        <AppText variant="h3">{t('map.layerList')}</AppText>
        {LAYERS.map((k) => (
          <View key={k} style={[styles.layer, { backgroundColor: colors.surface }]}>
            <View style={[styles.swatch, { backgroundColor: SWATCH[k] }]} />
            <AppText variant="body" style={styles.flex}>
              {t(`map.layer.${k}`)}
            </AppText>
            <Switch
              value={layers[k]}
              onValueChange={(v) => save({ base, layers: { ...layers, [k]: v } })}
              trackColor={{ true: Block.cobalt, false: colors.border }}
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

/** What was tapped: a catch (photo, title, by, when, note), one of my spots, or a launch / fishing spot. A pink block. */
function PickCard({ pick, onClose }: { pick: Pick; onClose: () => void }) {
  const { t } = useTranslation();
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
    <View style={[styles.card, styles.pick, { bottom: tabSpace }]}>
      {photo ? <Image source={photo} style={styles.photo} contentFit="cover" /> : null}
      <View style={styles.flex}>
        <AppText variant="h2" numberOfLines={2} style={styles.ink}>
          {title}
        </AppText>
        {by ? (
          <AppText variant="caption" numberOfLines={1} style={styles.ink}>
            {by}
          </AppText>
        ) : null}
        {note ? (
          <AppText variant="body" numberOfLines={2} style={styles.ink}>
            {note}
          </AppText>
        ) : null}
        {action ? (
          <Pressable onPress={action.go} accessibilityRole="link" style={styles.action}>
            <AppText variant="body" style={styles.white}>
              {action.label}
            </AppText>
            <ChevronRight size={16} color="#FFFFFF" strokeWidth={3} />
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
        <X size={20} color={Block.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  white: { color: '#FFFFFF' },
  ink: { color: Block.ink },
  tools: { position: 'absolute', right: Spacing.md, gap: Spacing.sm },
  hint: { position: 'absolute', alignSelf: 'center', borderRadius: Radius.md, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: Block.ink },
  card: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radius.xl,
    borderWidth: 2.5,
  },
  pick: { alignItems: 'flex-start', backgroundColor: Block.pink, borderColor: Block.ink },
  photo: { width: 84, height: 84, borderRadius: Radius.lg - 2 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 6,
    height: 38,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: Radius.md - 2,
    backgroundColor: Block.ink,
  },
  go: { borderRadius: Radius.md - 2, paddingHorizontal: 14, height: 38, justifyContent: 'center' },
  bases: { flexDirection: 'row', gap: Spacing.sm },
  base: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 48, borderRadius: Radius.md },
  layer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2, paddingLeft: 14, paddingRight: 10, minHeight: 52, borderRadius: Radius.lg - 2 },
  swatch: { width: 16, height: 16, borderRadius: 5, borderWidth: 2, borderColor: Block.ink },
});
