import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { GEAR_KINDS, GEAR_TIERS, gearApi, type GearItem, type GearKind } from '@/services/api/gear';
import { Radius, Spacing, useTheme } from '@/theme';
import { bi } from './bi';
import { useGear, useReorderGear } from './queries';
import { WALLS } from './wall-order';
import { AddGearSheet } from './components/AddGearSheet';
import { GearArt } from './components/GearArt';
import { GearWallView } from './components/GearWallView';
import { GEAR_TIER_NAMES, WALL_LEVELS } from './data/species-art';

/** One gear wall of the garage, close up: arrange what hangs on it, and the list of all gear under it. */
export function GearWallScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ wall?: string }>();
  const [wallNo, setWallNo] = useState(() => Math.min(WALLS - 1, Math.max(0, Number(params.wall) || 0)));
  const { colors } = useTheme();
  const { data, error, refetch } = useGear();
  const reorder = useReorderGear();
  const gear = data?.items ?? [];
  const wall = data?.wall;
  const [filter, setFilter] = useState<GearKind | 'all'>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const pick = gear.find((g) => g.id === selected) ?? null;
  const list = gear.filter((g) => filter === 'all' || g.kind === filter);
  const level = wall?.level ?? 1;

  const run = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
      await refetch();
    } catch (err) {
      setActionError((err as Error).message);
    }
  };
  const remove = (g: GearItem) =>
    Alert.alert(t('gear.removeTitle', { name: g.name }), t('gear.removeText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('gear.remove'),
        style: 'destructive',
        onPress: () =>
          void run(async () => {
            await gearApi.remove(g.id);
            setSelected(null);
          }),
      },
    ]);

  return (
    <Screen
      header={
        <NavHeader
          title={t('gear.wallTitle', { n: wallNo + 1 })}
          right={wall ? <Badge label={`LV.${level} ${bi(WALL_LEVELS[level - 1] ?? WALL_LEVELS[0])}`} tone="go" /> : undefined}
        />
      }
      onRefresh={() => void refetch()}
      scrollEnabled={!dragging}
    >
      {error && !wall ? <ErrorView message={error.message} onRetry={() => void refetch()} /> : null}
      {!wall && !error ? <LoadingView /> : null}
      {wall ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
            <Chip label={t('gear.all')} count={gear.length} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {GEAR_KINDS.map((k) => (
              <Chip key={k} label={t(`gear.kind.${k}`)} count={gear.filter((g) => g.kind === k).length} selected={filter === k} onPress={() => setFilter(k)} />
            ))}
          </ScrollView>
          <View style={styles.chipsWrap}>
            {Array.from({ length: WALLS }, (_, n) => (
              <Chip key={n} label={t('gear.wallTitle', { n: n + 1 })} selected={wallNo === n} onPress={() => setWallNo(n)} />
            ))}
          </View>
          <GearWallView
            items={gear}
            wall={wallNo}
            filter={filter}
            selected={selected}
            onSelect={setSelected}
            onAdd={() => setAdding(true)}
            onReorder={(ids) => {
              setActionError(null);
              reorder.mutate(ids, { onError: (err) => setActionError(err.message) });
            }}
            onDragging={setDragging}
          />
          {pick ? (
            <Card>
              <View style={styles.pick}>
                <View style={[styles.thumb, { backgroundColor: '#4a3524' }, pick.kind === 'rod' && styles.rodThumb]}>
                  <GearArt kind={pick.kind} id={pick.id} width={pick.kind === 'rod' ? 256 : 64} height={pick.kind === 'rod' ? 14 : 48} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="h3">{pick.name}</AppText>
                  <AppText variant="small" tone="secondary">
                    {[pick.brand, pick.spec].filter(Boolean).join(' · ') || t(`gear.kind.${pick.kind}`)}
                  </AppText>
                </View>
              </View>
              <View style={styles.chipsWrap}>
                {GEAR_TIERS.map((k) => (
                  <Chip
                    key={k}
                    label={bi(GEAR_TIER_NAMES[k])}
                    selected={pick.tier === k}
                    onPress={() => void run(() => gearApi.update(pick.id, { tier: k }))}
                  />
                ))}
                <Button small variant="danger" label={t('gear.remove')} onPress={() => remove(pick)} />
              </View>
            </Card>
          ) : (
            <AppText variant="small" tone="secondary">
              {t(gear.length ? 'gear.tapHint' : 'gear.empty')}
            </AppText>
          )}
          {actionError ? <AppText tone="bad">{actionError}</AppText> : null}
          <View style={[styles.levelRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <AppText variant="display">{wall.count}</AppText>
            <View style={styles.flex}>
              <AppText variant="body">{t('gear.onWall')}</AppText>
              <AppText variant="small" tone="secondary">
                {wall.next_level_at ? t('gear.toNext', { count: wall.next_level_at - wall.count }) : t('gear.topLevel')}
              </AppText>
            </View>
            <Button small label={t('gear.add')} icon={<Plus size={16} color={colors.onAccent} />} onPress={() => setAdding(true)} />
          </View>
          {list.length ? <AppText variant="h3">{t('gear.allItems')}</AppText> : null}
          {list.map((g) => (
            <Card key={g.id} onPress={() => setSelected(g.id)} accessibilityLabel={g.name}>
              <View style={styles.pick}>
                <View style={[styles.thumbSmall, { backgroundColor: '#4a3524' }, g.kind === 'rod' && styles.rodThumb]}>
                  <GearArt kind={g.kind} id={g.id} width={g.kind === 'rod' ? 176 : 44} height={g.kind === 'rod' ? 10 : 34} />
                </View>
                <View style={styles.flex}>
                  <AppText variant="body">{g.name}</AppText>
                  <AppText variant="small" tone="secondary">
                    {[t(`gear.kind.${g.kind}`), g.brand, g.spec].filter(Boolean).join(' · ')}
                  </AppText>
                </View>
                <Badge label={bi(GEAR_TIER_NAMES[g.tier])} tone={g.tier === 'main' ? 'go' : g.tier === 'use' ? 'ok' : 'muted'} />
              </View>
            </Card>
          ))}
        </>
      ) : null}
      <AddGearSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSaved={() => {
          setAdding(false);
          void refetch();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The chips run to the screen edges and scroll under them instead of being cut at the page margin.
  bleed: { marginHorizontal: -Spacing.md },
  chips: { gap: Spacing.sm, paddingHorizontal: Spacing.md },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' },
  pick: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4 },
  thumb: { width: 80, height: 64, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  thumbSmall: { width: 56, height: 46, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center' },
  // A whole rod is a hairline at this size: the thumbnail shows its handle end, four times larger, the rest cut off.
  rodThumb: { alignItems: 'flex-end', overflow: 'hidden', paddingRight: 4 },
  flex: { flex: 1, gap: 2 },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
  },
});
