import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { ChevronLeft } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { photoUrl, postsApi, type Post } from '@/services/api/posts';
import { useTheme } from '@/theme';
import { dayLabel, nice } from '../community/post-text';
import { miles, MILES, SEATTLE, type At } from './radar';
import { RadarMap } from './RadarMap';
import type { Circle, RadarMapHandle } from './radar-types';

/* The catch radar (owner 12/11, the web app's radar.js): the nearby catches as an exploration. It opens on the
   angler's spot with the 50-mile circle; a sweep turns while the public posts in the circle are fetched; then the
   pins appear and a sheet comes up with the list. Moving the map scans again around the new middle. The sheet has
   three heights (drag its handle); a pin or a row picks a post; a picked row opens it. Others' hidden spots come
   from the server already moved (posts_store.fuzz), so moving the radar never reveals a true spot. */

const SCAN_MS = 1600;
const MOVED_MILES = 2;
const SNAPS = [0.16, 0.5, 0.88];
const PURPLE = 'rgba(122,91,208,';

/** A wedge of the sweep: from `a` to `b` degrees, as a path in a 100×100 box. */
function wedge(a: number, b: number) {
  const p = (d: number) => [50 + 50 * Math.sin((d * Math.PI) / 180), 50 - 50 * Math.cos((d * Math.PI) / 180)];
  const [x1, y1] = p(a);
  const [x2, y2] = p(b);
  return `M50 50 L${x1} ${y1} A50 50 0 0 1 ${x2} ${y2} Z`;
}

export function RadarScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const params = useLocalSearchParams<{ lat?: string; lon?: string }>();
  const mapRef = useRef<RadarMapHandle>(null);
  const [center, setCenter] = useState<At | null>(params.lat ? { lat: Number(params.lat), lon: Number(params.lon) } : null);
  const [scanned, setScanned] = useState<At | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [noLocation, setNoLocation] = useState(false);
  const [snap, setSnap] = useState(-1);
  const [circle, setCircle] = useState<Circle | null>(null);
  const token = useRef(0);
  const turn = useSharedValue(0);
  const sheetY = useSharedValue(height);
  const sweepStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));
  const pingStyle = useAnimatedStyle(() => ({ opacity: interpolate(turn.get(), [0, 0.2, 2], [0, 0.9, 0]), transform: [{ scale: turn.get() / 2 }] }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sheetY.get() }] }));

  // Without a start point (opened directly), ask the phone; no location: Seattle.
  useEffect(() => {
    if (center) return;
    Location.getForegroundPermissionsAsync()
      .then((perm) => (perm.granted ? Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }) : null))
      .then((pos) => {
        if (pos) setCenter({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        else {
          setNoLocation(true);
          setCenter(SEATTLE);
        }
      })
      .catch(() => {
        setNoLocation(true);
        setCenter(SEATTLE);
      });
  }, [center]);

  const snapNow = useSharedValue(-1);
  const toSnap = useCallback(
    (i: number) => {
      setSnap(i);
      snapNow.set(i);
      sheetY.set(withTiming(height * (1 - SNAPS[i]), { duration: 280, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }));
    },
    [height, sheetY, snapNow],
  );

  // A scan: the sweep and the query start together; the pins and the list change when both are done.
  const scan = useCallback(
    async (c: At) => {
      const mine = ++token.current;
      const at = { lat: +c.lat.toFixed(4), lon: +c.lon.toFixed(4) };
      setScanned(at);
      setScanning(true);
      setError('');
      turn.set(0);
      turn.set(withTiming(2, { duration: SCAN_MS, easing: Easing.linear }));
      const [found] = await Promise.all([
        postsApi.feed('local', at).then(
          (items) => ({ items }),
          (err: Error) => ({ error: err.message }),
        ),
        new Promise((r) => setTimeout(r, SCAN_MS)),
      ]);
      if (mine !== token.current) return;
      setScanning(false);
      if ('error' in found) {
        setError(found.error);
        return;
      }
      setPosts(found.items);
      setChosen(null);
      if (snapNow.get() < 0) toSnap(1); // the first time, the sheet comes up to half
    },
    [turn, toSnap, snapNow],
  );
  const started = useRef(false);
  useEffect(() => {
    if (!center || started.current) return;
    started.current = true;
    const id = setTimeout(() => void scan(center), 0);
    return () => clearTimeout(id);
  }, [center, scan]);

  // The sheet is dragged by its top; let go and it goes to the nearest height (a flick goes one further).
  const [drag] = useState(() => {
    const from = () => height * (1 - SNAPS[Math.max(snapNow.get(), 0)]);
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6,
      onPanResponderMove: (_, g) => sheetY.set(Math.max(height * 0.08, Math.min(height * 0.9, from() + g.dy))),
      onPanResponderRelease: (_, g) => {
        const v = 1 - (from() + g.dy) / height;
        const now = snapNow.get();
        let i = SNAPS.reduce((best, x, k) => (Math.abs(x - v) < Math.abs(SNAPS[best] - v) ? k : best), 0);
        if (g.vy < -1.2) i = Math.min(SNAPS.length - 1, Math.max(i, now + 1));
        if (g.vy > 1.2) i = Math.max(0, Math.min(i, now - 1));
        setSnap(i);
        snapNow.set(i);
        sheetY.set(withTiming(height * (1 - SNAPS[i]), { duration: 280, easing: Easing.bezier(0.2, 0.8, 0.2, 1) }));
      },
    });
  });

  const pick = (p: Post, fly: boolean) => {
    setChosen(p.id);
    if (fly && p.lat != null && p.lon != null) {
      if (snap === SNAPS.length - 1) toSnap(1); // the map has to show: down to half
      mapRef.current?.flyTo({ lat: p.lat, lon: p.lon }, p.approximate ? 10.5 : 11.5);
    }
  };
  const see = (p: Post) => router.push({ pathname: '/post/[id]', params: { id: p.id } });
  const visible = snap < 0 ? 0 : SNAPS[snap];
  const n = posts.length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {center ? (
        <RadarMap
          ref={mapRef}
          center={scanned ?? center}
          posts={posts}
          chosen={chosen}
          bottom={Math.round(height * Math.min(visible || 0.5, 0.5))}
          onPost={(p) => {
            pick(p, false);
            see(p);
          }}
          onCircle={(c) =>
            setCircle((was) => (was && Math.abs(was.x - c.x) < 0.5 && Math.abs(was.y - c.y) < 0.5 && Math.abs(was.r - c.r) < 0.5 ? was : c))
          }
          onSettled={(mid) => {
            if (!scanned || miles(scanned, mid) > MOVED_MILES) void scan(mid);
          }}
        />
      ) : null}
      {scanning && circle ? (
        <View
          pointerEvents="none"
          style={[styles.sweepBox, { top: circle.y - circle.r, left: circle.x - circle.r, width: circle.r * 2, height: circle.r * 2 }]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, sweepStyle]}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100">
              {Array.from({ length: 22 }, (_, i) => {
                const a = 250 + i * 5;
                return <Path key={i} d={wedge(a, a + 5.2)} fill={`${PURPLE}${((i / 21) ** 2 * 0.6).toFixed(3)})`} />;
              })}
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.ping, pingStyle]} />
        </View>
      ) : null}
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/community'))}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.close}
        >
          <ChevronLeft size={22} color="#fff" />
        </Pressable>
        <AppText style={styles.title}>{t('radar.title', { miles: MILES })}</AppText>
      </View>
      <Animated.View style={[styles.sheet, { backgroundColor: colors.background, height: height * 0.92, paddingBottom: insets.bottom }, sheetStyle]}>
        <View {...drag.panHandlers}>
          <View style={styles.grab}>
            <View style={styles.grabBar} />
          </View>
          <View style={[styles.head, { borderBottomColor: colors.border }]}>
            {scanning ? (
              <AppText style={styles.headTitle}>{t('radar.scanning', { miles: MILES })}</AppText>
            ) : error ? (
              <>
                <AppText style={styles.headTitle}>{t('radar.failed')}</AppText>
                <AppText tone="secondary" style={styles.headSub}>
                  {error}
                </AppText>
              </>
            ) : (
              <>
                <AppText style={styles.headTitle}>{n ? t('radar.count', { count: n, miles: MILES }) : t('radar.none', { miles: MILES })}</AppText>
                <AppText tone="secondary" style={styles.headSub}>
                  {noLocation ? t('radar.seattle') : n ? t('radar.tap') : t('radar.drag')}
                </AppText>
              </>
            )}
          </View>
        </View>
        <ScrollView scrollEnabled={snap === SNAPS.length - 1} contentContainerStyle={styles.list}>
          {posts.map((p) => {
            const away = p.lat != null && p.lon != null && scanned ? `${Math.round(miles(scanned, { lat: p.lat, lon: p.lon }))} mi` : '';
            const name = p.count
              ? `${nice(p.species) || t('posts.catch')}${p.water ? ` · ${p.water}` : ''}`
              : `${t('radar.skunked')}${p.water ? ` · ${p.water}` : ''}`;
            const on = chosen === p.id;
            return (
              <Pressable key={p.id} onPress={() => (on ? see(p) : pick(p, true))} style={[styles.row, on && styles.rowOn]}>
                <View style={styles.pic}>
                  {p.photos[0] ? (
                    <Image source={photoUrl(p.photos[0], true)} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : (
                    <AppText style={styles.letter}>{(nice(p.species) || '?').slice(0, 1)}</AppText>
                  )}
                </View>
                <View style={styles.words}>
                  <AppText numberOfLines={1} style={styles.rowTitle}>
                    {name}
                  </AppText>
                  <AppText numberOfLines={1} tone="secondary" style={styles.rowSub}>
                    {[p.mine ? t('posts.me') : p.author, dayLabel(p.fished_on), away, p.approximate ? t('radar.approx') : ''].filter(Boolean).join(' · ')}
                  </AppText>
                </View>
                <Pressable onPress={() => see(p)} hitSlop={8}>
                  <AppText tone="secondary" style={styles.go}>
                    ›
                  </AppText>
                </Pressable>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  close: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(11,19,20,0.75)', alignItems: 'center', justifyContent: 'center' },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
    backgroundColor: 'rgba(11,19,20,0.75)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  sweepBox: { position: 'absolute', borderRadius: 999, overflow: 'hidden' },
  ping: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 999, borderWidth: 2, borderColor: 'rgba(122,91,208,0.75)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -8 },
    elevation: 16,
  },
  grab: { paddingTop: 8, paddingBottom: 4, alignItems: 'center' },
  grabBar: { width: 38, height: 5, borderRadius: 3, backgroundColor: '#3B4F4B' },
  head: { paddingTop: 2, paddingHorizontal: 18, paddingBottom: 10, gap: 2, borderBottomWidth: 1 },
  headTitle: { fontSize: 16, fontWeight: '700' },
  headSub: { fontSize: 12.5 },
  list: { paddingTop: 6, paddingHorizontal: 10, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 12 },
  rowOn: { backgroundColor: '#172625', borderWidth: 1.5, borderColor: '#8B6FE0' },
  pic: { width: 58, height: 58, borderRadius: 10, overflow: 'hidden', backgroundColor: '#24403C', alignItems: 'center', justifyContent: 'center' },
  letter: { fontWeight: '800', fontSize: 22, color: '#CCFFEE' },
  words: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  rowSub: { fontSize: 12.5 },
  go: { fontSize: 24, paddingHorizontal: 6 },
});
