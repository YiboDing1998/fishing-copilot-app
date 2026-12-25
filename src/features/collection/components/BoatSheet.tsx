import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Chip } from '@/components/ui/chip';
import { BOAT_TYPES, gearApi, type Boat, type BoatType } from '@/services/api/gear';
import { Radius, Spacing, useTheme } from '@/theme';
import { BOAT_BRANDS } from '../data/boat-catalog';
import { BOAT_THUMBS, PARKED } from '../data/scenes';
import { useReorderGear } from '../queries';

/**
 * One boat slot of the garage: which boat is parked in it, swap in another boat you own, remove a boat, or add one by
 * picking its type, then its maker, then the model ("other" for a boat that is not listed; boats have no names).
 * `index` is the slot's place in the parking order (the first PARKED boats are in the garage).
 */
export function BoatSheet({ index, boats, onClose }: { index: number | null; boats: Boat[]; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const client = useQueryClient();
  const reorder = useReorderGear();
  const [type, setType] = useState<BoatType>('rowboat');
  /** null = still choosing; 'other' = a boat that is not in the list. */
  const [brand, setBrand] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const here = index === null ? undefined : boats[index];
  const listed = BOAT_BRANDS[type].find((b) => b.name === brand);
  const ready = brand === 'other' || (!!listed && !!model);
  const label = (boat: Boat) => (boat.brand && boat.model ? `${boat.brand} ${boat.model}` : t(`garage.boat.${boat.type}`));
  const pickBrand = (next: string | null) => {
    setBrand(next);
    setModel(null);
  };

  const save = (ids: string[]) => {
    setError(null);
    reorder.mutate(ids, { onError: (err) => setError(err.message), onSuccess: onClose });
  };
  /** The boat trades places with whatever is in this slot. */
  const park = (boat: Boat) => {
    if (index === null) return;
    const ids = boats.map((b) => b.id);
    const from = ids.indexOf(boat.id);
    const to = Math.min(index, ids.length - 1);
    [ids[from], ids[to]] = [ids[to], ids[from]];
    save(ids);
  };
  const add = useMutation({
    // A new boat goes into the slot that was tapped; the boat that was there moves down the order.
    mutationFn: async (slot: number) => {
      const made = await gearApi.addBoat({ type, brand: listed ? listed.name : null, model: listed ? model : null });
      const ids = boats.map((b) => b.id);
      ids.splice(Math.min(slot, ids.length), 0, made.id);
      return gearApi.order(ids);
    },
    onMutate: () => setError(null),
    onError: (err) => setError(err.message),
    onSuccess: () => {
      pickBrand(null);
      onClose();
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['gear'] }),
  });
  const removal = useMutation({
    mutationFn: gearApi.remove,
    onMutate: () => setError(null),
    onError: (err) => setError(err.message),
    onSuccess: onClose,
    onSettled: () => client.invalidateQueries({ queryKey: ['gear'] }),
  });
  const remove = (boat: Boat) =>
    Alert.alert(t('gear.removeTitle', { name: label(boat) }), t('garage.removeText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('gear.remove'), style: 'destructive', onPress: () => removal.mutate(boat.id) },
    ]);

  return (
    <Sheet visible={index !== null} title={t('garage.slotTitle', { n: (index ?? 0) + 1 })} onClose={onClose}>
      {boats.length ? (
        <AppText variant="caption" tone="secondary">
          {t('garage.yourBoats')}
        </AppText>
      ) : null}
      {boats.map((boat, i) => (
        <View key={boat.id} style={[styles.row, { backgroundColor: colors.surface, borderColor: boat === here ? colors.text : 'transparent' }]}>
          <Image source={BOAT_THUMBS[boat.type]} style={styles.thumb} contentFit="contain" />
          <View style={styles.flex}>
            <AppText variant="body">{label(boat)}</AppText>
            <AppText variant="small" tone="secondary">
              {t(`garage.boat.${boat.type}`)}
            </AppText>
          </View>
          {boat === here ? (
            <Badge label={t('garage.here')} tone="go" />
          ) : (
            <Button small variant="secondary" label={t(i < PARKED ? 'garage.swap' : 'garage.park')} onPress={() => park(boat)} />
          )}
          <Button small variant="danger" label={t('gear.remove')} onPress={() => remove(boat)} />
        </View>
      ))}
      <AppText variant="caption" tone="secondary">
        {t('garage.addBoat')}
      </AppText>
      <View style={styles.types}>
        {BOAT_TYPES.map((k) => (
          <Pressable
            key={k}
            onPress={() => {
              setType(k);
              pickBrand(null);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: type === k }}
            accessibilityLabel={t(`garage.boat.${k}`)}
            style={[styles.type, { borderColor: type === k ? colors.text : 'transparent', backgroundColor: colors.surface }]}
          >
            <Image source={BOAT_THUMBS[k]} style={styles.typeArt} contentFit="contain" />
            <AppText variant="small">{t(`garage.boat.${k}`)}</AppText>
          </Pressable>
        ))}
      </View>
      <AppText variant="caption" tone="secondary">
        {t('garage.brandLabel')}
      </AppText>
      <View style={styles.types}>
        {BOAT_BRANDS[type].map((b) => (
          <Chip key={b.name} label={b.name} selected={brand === b.name} onPress={() => pickBrand(b.name)} />
        ))}
        <Chip label={t('garage.otherBoat')} selected={brand === 'other'} onPress={() => pickBrand('other')} />
      </View>
      {listed ? (
        <>
          <AppText variant="caption" tone="secondary">
            {t('garage.modelLabel')}
          </AppText>
          <View style={styles.types}>
            {listed.models.map((m) => (
              <Chip key={m} label={m} selected={model === m} onPress={() => setModel(m)} />
            ))}
          </View>
        </>
      ) : null}
      {error ? <AppText tone="bad">{error}</AppText> : null}
      <Button label={t('garage.parkNew')} onPress={() => index !== null && add.mutate(index)} loading={add.isPending} disabled={!ready} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderWidth: 2.5, borderRadius: Radius.lg, padding: Spacing.sm },
  thumb: { width: 72, height: 44 },
  flex: { flex: 1, gap: 2 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  type: { width: '31%', alignItems: 'center', gap: 4, borderWidth: 2.5, borderRadius: Radius.lg - 2, paddingVertical: Spacing.sm },
  typeArt: { width: '90%', height: 46 },
});
