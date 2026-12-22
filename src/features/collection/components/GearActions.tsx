import React from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { GEAR_TIERS, type GearItem } from '@/services/api/gear';
import { Spacing } from '@/theme';
import { bi } from '../bi';
import { GEAR_TIER_NAMES } from '../data/species-art';
import { useRemoveGear, useUpdateGear } from '../queries';

/** What can be done to one piece of gear: say how often it is used, or remove it (asked first). */
export function GearActions({ item }: { item: GearItem }) {
  const { t } = useTranslation();
  const update = useUpdateGear();
  const remove = useRemoveGear();
  const failed = update.error ?? remove.error;
  const ask = () =>
    Alert.alert(t('gear.removeTitle', { name: item.name }), t('gear.removeText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('gear.remove'), style: 'destructive', onPress: () => remove.mutate(item.id) },
    ]);
  return (
    <>
      <View style={styles.row}>
        {GEAR_TIERS.map((k) => (
          <Chip key={k} label={bi(GEAR_TIER_NAMES[k])} selected={item.tier === k} onPress={() => update.mutate({ id: item.id, tier: k })} />
        ))}
        <Button small variant="danger" label={t('gear.remove')} onPress={ask} />
      </View>
      {failed ? <AppText tone="bad">{failed.message}</AppText> : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' },
});
