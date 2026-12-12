import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { LocateFixed } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { EmptyView } from '@/components/ui/state-views';
import { ApiError } from '@/services/api/api-error';
import { mapApi, WATER_KINDS, type Box, type Point, type WaterCard, type WaterKind } from '@/services/api/map';
import { communityConfigured } from '@/services/api/v1-client';
import { Radius, Spacing, useTheme } from '@/theme';
import { MapCanvas, type MapCanvasHandle } from './MapCanvas';
import { WaterRow } from './WaterRow';

// Puget Sound: Washington is the first region with full water data.
const START = { latitude: 47.6, longitude: -122.3, latitudeDelta: 1.6, longitudeDelta: 1.6 };
const SETTLE_MS = 450;

export function MapScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const canvas = useRef<MapCanvasHandle>(null);
  const list = useRef<FlatList<WaterCard>>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [kind, setKind] = useState<WaterKind | null>(null);
  const [near, setNear] = useState<Point | null>(null);
  const [waters, setWaters] = useState<WaterCard[]>([]);
  const [summary, setSummary] = useState<{ waters_count: number; catches_count: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onView = useCallback((b: Box) => setBox(b), []);

  // Load the waters in view once the map stops moving.
  useEffect(() => {
    if (!box || !communityConfigured) return;
    const controller = { cancelled: false };
    const timer = setTimeout(async () => {
      try {
        const res = await mapApi.waters(box, { kind, near });
        if (controller.cancelled) return;
        setWaters(res.data);
        setSummary(res.summary);
        setError(null);
      } catch (err) {
        if (!controller.cancelled) setError(err instanceof ApiError ? err.message : String(err));
      }
    }, SETTLE_MS);
    return () => {
      controller.cancelled = true;
      clearTimeout(timer);
    };
  }, [box, kind, near]);

  const locate = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return;
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    setNear(here);
    canvas.current?.goTo(here);
  };

  const select = (id: string | null) => {
    setSelected(id);
    const index = id ? waters.findIndex((w) => w.id === id) : -1;
    if (index >= 0) list.current?.scrollToIndex({ index, animated: true, viewPosition: 0 });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <MapCanvas ref={canvas} initial={START} waters={waters} selected={selected} onView={onView} onSelect={select} />

      <View style={[styles.top, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <View style={[styles.titleBar, { backgroundColor: colors.tabBar, borderColor: colors.border }]}>
          <AppText variant="h2">{t('map.title')}</AppText>
          {summary ? (
            <AppText variant="small" tone="secondary">
              {t('map.summary', { waters: summary.waters_count, catches: summary.catches_count })}
            </AppText>
          ) : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={t('map.allWaters')} selected={!kind} onPress={() => setKind(null)} />
          {WATER_KINDS.map((k) => (
            <Chip key={k} label={t(`map.kind.${k}`)} selected={kind === k} onPress={() => setKind(kind === k ? null : k)} />
          ))}
        </ScrollView>
      </View>

      <Pressable
        onPress={() => void locate()}
        accessibilityRole="button"
        accessibilityLabel={t('map.locate')}
        style={[styles.locate, { backgroundColor: colors.tabBar, borderColor: colors.border }]}
      >
        <LocateFixed size={20} color={colors.accentText} />
      </Pressable>

      <View style={[styles.panel, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {!communityConfigured ? (
          <EmptyView title={t('community.notConnectedTitle')} text={t('community.notConnected')} />
        ) : error ? (
          <AppText tone="bad" style={styles.pad}>
            {error}
          </AppText>
        ) : waters.length === 0 ? (
          <AppText tone="secondary" style={styles.pad}>
            {box ? t('map.none') : t('common.loading')}
          </AppText>
        ) : (
          <FlatList
            ref={list}
            data={waters}
            keyExtractor={(w) => w.id}
            contentContainerStyle={styles.list}
            onScrollToIndexFailed={() => undefined}
            renderItem={({ item }) => (
              <WaterRow
                water={item}
                selected={selected === item.id}
                onPress={() => router.push({ pathname: '/water/[id]', params: { id: item.id } })}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, gap: Spacing.sm, paddingHorizontal: Spacing.md },
  titleBar: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: Spacing.md, paddingVertical: 10, gap: 2 },
  chips: { gap: Spacing.sm },
  locate: { position: 'absolute', right: Spacing.md, bottom: '46%', width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%', borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl, borderTopWidth: StyleSheet.hairlineWidth, paddingBottom: 84 },
  list: { padding: Spacing.md, gap: Spacing.sm },
  pad: { padding: Spacing.md },
});
