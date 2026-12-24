import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useVoiceInput } from '@/components/app/voice-input';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { catchRecordsApi, type CatchRecord, type Learning, type LearningInput } from '@/services/api/catch-records';
import { TellBox } from './TellBox';
import { TimeField } from './TimeField';

type Props = {
  id: string;
  learning: Learning | null;
  /** When it was caught, local: where the time pickers start. */ day: string;
  onClose: () => void;
  onSaved: (r: CatchRecord) => void;
};

const depth = (v: string) => (v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/** Say more about a catch, or correct what was picked out of the words. Only what changed is sent: a field sent is the angler's own from then on. */
export function LearningSheet({ id, learning, day, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const [words, setWords] = useState(learning?.transcript ?? '');
  const [kept, setKept] = useState(learning?.kept ?? null);
  const [gear, setGear] = useState(learning?.gear_text ?? '');
  const [bait, setBait] = useState(learning?.bait_text ?? '');
  const [from, setFrom] = useState(String(learning?.depth_min_ft ?? ''));
  const [to, setTo] = useState(String(learning?.depth_max_ft ?? ''));
  const [note, setNote] = useState(learning?.private_note ?? '');
  // The wall clock where it was caught; sent without a zone, the server puts the catch's own back.
  const [start, setStart] = useState(learning?.started_at?.slice(0, 16) ?? '');
  const [end, setEnd] = useState(learning?.ended_at?.slice(0, 16) ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const voice = useVoiceInput('catch', (said) => setWords((old) => [old.trim(), said].filter(Boolean).join(' ')));

  const save = async () => {
    if (start && end && end <= start) return setError(t('tell.order'));
    const [low, high] = [depth(from) ?? depth(to), depth(to) ?? depth(from)];
    const now: LearningInput = {
      transcript: words.trim(),
      kept,
      gear_text: gear.trim() || null,
      bait_text: bait.trim() || null,
      depth_min_ft: low != null && high != null ? Math.min(low, high) : null,
      depth_max_ft: low != null && high != null ? Math.max(low, high) : null,
      private_note: note.trim() || null,
      started_at: start || null,
      ended_at: end || null,
    };
    const old: LearningInput = {
      ...learning,
      transcript: learning?.transcript ?? '',
      started_at: learning?.started_at?.slice(0, 16),
      ended_at: learning?.ended_at?.slice(0, 16),
    };
    const changed = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== (old[k as keyof LearningInput] ?? null))) as LearningInput;
    if (!Object.keys(changed).length) return onClose();
    setSaving(true);
    try {
      onSaved(await catchRecordsApi.setLearning(id, changed));
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const time = (label: string, value: string, set: (v: string) => void) => (
    <View style={styles.row}>
      <AppText style={styles.flex}>{label}</AppText>
      {value ? <TimeField value={value} onChange={set} /> : null}
      <Button small variant="ghost" label={t(value ? 'tell.clear' : 'tell.set')} onPress={() => set(value ? '' : day)} />
    </View>
  );

  return (
    <Sheet
      visible
      title={t('tell.title')}
      onClose={onClose}
      footer={
        <>
          {error ? (
            <AppText variant="small" tone="bad">
              {error}
            </AppText>
          ) : null}
          <Button label={t('common.save')} onPress={() => void save()} loading={saving} disabled={!!voice.bar} />
        </>
      }
    >
      <TellBox words={words} onWords={setWords} kept={kept} onKept={setKept} voice={voice} />
      {time(t('tell.start'), start, setStart)}
      {time(t('tell.end'), end, setEnd)}
      <TextField label={t('tell.gear')} value={gear} onChangeText={setGear} maxLength={300} />
      <TextField label={t('tell.bait')} value={bait} onChangeText={setBait} maxLength={300} />
      <View style={styles.row}>
        <TextField label={t('tell.depthFrom')} value={from} onChangeText={setFrom} keyboardType="decimal-pad" />
        <TextField label={t('tell.depthTo')} value={to} onChangeText={setTo} keyboardType="decimal-pad" />
      </View>
      <TextField label={t('tell.note')} value={note} onChangeText={setNote} multiline maxLength={3000} />
    </Sheet>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, flex: { flex: 1 } });
