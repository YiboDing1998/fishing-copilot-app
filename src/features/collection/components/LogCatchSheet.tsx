import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { collectionApi, type CardEvent, type Species } from '@/services/api/collection';
import { Spacing } from '@/theme';
import { addDays, dayLabel, isoDate } from '@/utils/dates';
import { buildCatch, type CatchForm } from '../catch-form';

const empty = (code = ''): CatchForm => ({
  speciesCode: code,
  day: isoDate(new Date()),
  lengthIn: '',
  weightLb: '',
  water: '',
  bait: '',
  notes: '',
  released: null,
});

type Props = {
  visible: boolean;
  species: Species[];
  initialSpecies?: string;
  onClose: () => void;
  onSaved: (speciesCode: string, event: CardEvent) => void;
};

/** "Log a catch": species, day, size in inches / pounds, water, bait, notes. A new species unlocks its card. */
export function LogCatchSheet({ visible, species, initialSpecies, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CatchForm>(() => empty(initialSpecies));
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(new Date(), -i)));
  const set = <K extends keyof CatchForm>(key: K, value: CatchForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const picked = species.find((s) => s.code === form.speciesCode);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? species.filter((s) => s.name.toLowerCase().includes(q) || s.scientific_name.toLowerCase().includes(q)) : species;
  }, [query, species]);

  // A fresh form each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setForm(empty(initialSpecies));
      setError(null);
      setQuery('');
    }
  }

  const save = async () => {
    const built = buildCatch(form, picked);
    if ('error' in built) {
      setError(t(built.error));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await collectionApi.logCatch(built.body);
      onSaved(built.body.species_code, res.card_event);
    } catch (err) {
      const message = (err as Error).message;
      setError(t(message, { defaultValue: message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} title={t('logCatch.title')} onClose={onClose} footer={<Button label={t('logCatch.save')} onPress={save} loading={busy} />}>
      <AppText variant="caption" tone="secondary">
        {t('logCatch.species')}
        {picked ? ` · ${picked.name}` : ''}
      </AppText>
      <TextField value={query} onChangeText={setQuery} placeholder={t('logCatch.searchSpecies')} autoCorrect={false} />
      <View style={styles.wrap}>
        {list.map((s) => (
          <Chip key={s.code} label={s.name} selected={form.speciesCode === s.code} onPress={() => set('speciesCode', s.code)} />
        ))}
      </View>
      <AppText variant="caption" tone="secondary">
        {t('logCatch.when')}
      </AppText>
      <View style={styles.wrap}>
        {days.map((d, i) => (
          <Chip
            key={d}
            label={i === 0 ? t('common.today') : i === 1 ? t('common.yesterday') : dayLabel(d, { weekday: 'short', day: 'numeric' })}
            selected={form.day === d}
            onPress={() => set('day', d)}
          />
        ))}
      </View>
      <View style={styles.row}>
        <TextField label={t('logCatch.length')} value={form.lengthIn} onChangeText={(v) => set('lengthIn', v)} keyboardType="decimal-pad" placeholder="16" />
        <TextField label={t('logCatch.weight')} value={form.weightLb} onChangeText={(v) => set('weightLb', v)} keyboardType="decimal-pad" placeholder="2.2" />
      </View>
      <TextField label={t('logCatch.water')} value={form.water} onChangeText={(v) => set('water', v)} placeholder="Lake Sammamish" maxLength={80} />
      <TextField label={t('logCatch.bait')} value={form.bait} onChangeText={(v) => set('bait', v)} placeholder="Crawfish jig" maxLength={40} />
      <TextField
        label={t('logCatch.notes')}
        value={form.notes}
        onChangeText={(v) => set('notes', v)}
        placeholder={t('logCatch.notesPh')}
        maxLength={500}
        multiline
      />
      <View style={styles.wrap}>
        <Chip label={t('logCatch.released')} selected={form.released === true} onPress={() => set('released', form.released === true ? null : true)} />
        <Chip label={t('logCatch.kept')} selected={form.released === false} onPress={() => set('released', form.released === false ? null : false)} />
      </View>
      <AppText variant="small" tone="secondary">
        {t('logCatch.xpNote')}
      </AppText>
      {error ? <AppText tone="bad">{error}</AppText> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
});
