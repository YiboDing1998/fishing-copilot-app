import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { GEAR_KINDS, GEAR_TIERS, gearApi, type GearKind, type GearTier } from '@/services/api/gear';
import { Spacing } from '@/theme';
import { bi } from '../bi';
import { GEAR_TIER_NAMES } from '../data/species-art';

/** "Add gear": kind, name, brand, spec, how often it is used. Trip plans can use what is on the wall. */
export function AddGearSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<GearKind>('rod');
  const [tier, setTier] = useState<GearTier>('main');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [spec, setSpec] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A fresh form each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName('');
      setBrand('');
      setSpec('');
      setError(null);
    }
  }

  const save = async () => {
    if (!name.trim()) {
      setError(t('gear.errName'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await gearApi.add({ kind, tier, name: name.trim(), brand: brand.trim() || null, spec: spec.trim() || null });
      onSaved();
    } catch (err) {
      const message = (err as Error).message;
      setError(t(message, { defaultValue: message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} title={t('gear.add')} onClose={onClose} footer={<Button label={t('gear.hang')} onPress={save} loading={busy} />}>
      <AppText variant="caption" tone="secondary">
        {t('gear.kindLabel')}
      </AppText>
      <View style={styles.wrap}>
        {GEAR_KINDS.map((k) => (
          <Chip key={k} label={t(`gear.kind.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </View>
      <TextField label={t('gear.name')} value={name} onChangeText={setName} placeholder={t(`gear.namePh.${kind}`)} maxLength={80} />
      <View style={styles.row}>
        <TextField label={t('gear.brand')} value={brand} onChangeText={setBrand} placeholder="St. Croix" maxLength={40} />
        <TextField label={t('gear.spec')} value={spec} onChangeText={setSpec} placeholder={t('gear.specPh')} maxLength={80} />
      </View>
      <AppText variant="caption" tone="secondary">
        {t('gear.tierLabel')}
      </AppText>
      <View style={styles.wrap}>
        {GEAR_TIERS.map((k) => (
          <Chip key={k} label={bi(GEAR_TIER_NAMES[k])} selected={tier === k} onPress={() => setTier(k)} />
        ))}
      </View>
      {error ? <AppText tone="bad">{error}</AppText> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
});
