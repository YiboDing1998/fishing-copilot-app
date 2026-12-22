import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { GEAR_KINDS } from '@/services/api/gear';
import { Radius, Spacing, useTheme } from '@/theme';
import { bi } from './bi';
import { AddGearSheet } from './components/AddGearSheet';
import { GearActions } from './components/GearActions';
import { GearArt } from './components/GearArt';
import { GARAGE } from './data/scenes';
import { GEAR_TIER_NAMES } from './data/species-art';
import { useGear } from './queries';

/**
 * Everything the angler owns as one plain list, kind by kind, then the boats: the quick way to see what there is
 * without walking the garage's walls. Tap a piece of gear to say how often it is used, or to remove it; boats are
 * changed at their bay in the garage.
 * Simple on purpose: the whole list is on the page, without paging or search. That is fine for the few dozen items
 * an angler has; past a few hundred it needs a virtualized list.
 */
export function GearListScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data, error, refetch } = useGear();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const gear = data?.items ?? [];
  const boats = data?.boats ?? [];
  const block = [styles.block, { backgroundColor: colors.surface, borderColor: colors.border }];
  const rule = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider };

  return (
    <Screen
      header={
        <NavHeader
          title={t('gear.listTitle')}
          subtitle={data ? t('garage.count', { gear: gear.length, boats: boats.length }) : undefined}
          right={<Button small label={t('gear.add')} icon={<Plus size={16} color={colors.onAccent} />} onPress={() => setAdding(true)} />}
        />
      }
      onRefresh={() => void refetch()}
    >
      {error && !data ? <ErrorView message={error.message} onRetry={() => void refetch()} /> : null}
      {!data && !error ? <LoadingView /> : null}
      {data && !gear.length && !boats.length ? <AppText tone="secondary">{t('gear.empty')}</AppText> : null}
      {GEAR_KINDS.map((kind) => {
        const list = gear.filter((g) => g.kind === kind);
        if (!list.length) return null;
        return (
          <View key={kind} style={styles.group}>
            <AppText variant="small" tone="secondary">
              {t(`gear.kind.${kind}`)} · {list.length}
            </AppText>
            <View style={block}>
              {list.map((g, i) => (
                <View key={g.id} style={i ? rule : null}>
                  <Pressable
                    onPress={() => setOpen(open === g.id ? null : g.id)}
                    accessibilityRole="button"
                    accessibilityLabel={g.name}
                    accessibilityState={{ expanded: open === g.id }}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <View style={[styles.thumb, kind === 'rod' && styles.rodThumb]}>
                      <GearArt kind={kind} id={g.id} width={kind === 'rod' ? 160 : 36} height={kind === 'rod' ? 9 : 28} />
                    </View>
                    <View style={styles.flex}>
                      <AppText variant="body" numberOfLines={1}>
                        {g.name}
                      </AppText>
                      {g.brand || g.spec ? (
                        <AppText variant="small" tone="secondary" numberOfLines={1}>
                          {[g.brand, g.spec].filter(Boolean).join(' · ')}
                        </AppText>
                      ) : null}
                    </View>
                    <Badge label={bi(GEAR_TIER_NAMES[g.tier])} tone={g.tier === 'main' ? 'go' : g.tier === 'use' ? 'ok' : 'muted'} />
                  </Pressable>
                  {open === g.id ? (
                    <View style={styles.actions}>
                      <GearActions item={g} />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        );
      })}
      {boats.length ? (
        <View style={styles.group}>
          <AppText variant="small" tone="secondary">
            {t('garage.yourBoats')} · {boats.length}
          </AppText>
          <View style={block}>
            {boats.map((b, i) => (
              <View key={b.id} style={[styles.row, i ? rule : null]}>
                <View style={styles.flex}>
                  <AppText variant="body" numberOfLines={1}>
                    {b.brand && b.model ? `${b.brand} ${b.model}` : t(`garage.boat.${b.type}`)}
                  </AppText>
                  {b.brand && b.model ? (
                    <AppText variant="small" tone="secondary" numberOfLines={1}>
                      {t(`garage.boat.${b.type}`)}
                    </AppText>
                  ) : null}
                </View>
                {i < GARAGE.slots.length ? <Badge label={t('garage.slotTitle', { n: i + 1 })} tone="go" /> : null}
              </View>
            ))}
          </View>
        </View>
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
  group: { gap: Spacing.sm },
  block: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, paddingHorizontal: Spacing.md, paddingVertical: 10 },
  pressed: { opacity: 0.7 },
  thumb: { width: 46, height: 36, borderRadius: Radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4a3524' },
  // A whole rod is a hairline at this size: the thumbnail shows its handle end, larger, the rest cut off.
  rodThumb: { alignItems: 'flex-end', overflow: 'hidden', paddingRight: 4 },
  flex: { flex: 1, gap: 2 },
  actions: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.sm + 4, gap: Spacing.sm },
});
