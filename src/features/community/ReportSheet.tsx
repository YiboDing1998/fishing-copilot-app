import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { peopleApi } from '@/services/api/people';
import { postsApi, REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from '@/services/api/posts';
import { Spacing } from '@/theme';
import { blockPerson, type Person } from '../people/block';

/** What is reported: a post or a comment by its id, an angler by their public id. */
export type ReportTarget = {
  kind: 'post' | 'comment' | 'user';
  id: string;
  /** The angler behind it, when blocking them can be offered after the report. */
  who?: Person;
};

const SEND = { post: postsApi.report, comment: postsApi.reportComment, user: peopleApi.report };

/**
 * Report a post, a comment or an angler: a reason must be picked, a note is optional. After the report the angler
 * can be blocked in the same breath.
 */
export function ReportSheet({
  target,
  onClose,
  onBlocked,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  /** The angler behind what was reported has just been blocked too. */
  onBlocked?: (target: ReportTarget) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    setReason(null);
    setNote('');
    onClose();
  };
  const send = async () => {
    if (!target || !reason) return;
    setBusy(true);
    try {
      await SEND[target.kind](target.id, reason, note.trim());
      const who = target.who;
      close();
      Alert.alert(
        t('report.done'),
        t('report.doneText'),
        who
          ? [
              { text: t('report.alsoBlock', { name: who.name }), style: 'destructive', onPress: () => blockPerson(who, () => onBlocked?.(target)) },
              { text: t('common.close'), style: 'cancel' },
            ]
          : undefined,
      );
    } catch (err) {
      Alert.alert(t('common.error'), (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={!!target}
      title={t(`report.title.${target?.kind ?? 'post'}`)}
      onClose={close}
      footer={<Button label={t('report.send')} onPress={() => void send()} disabled={!reason} loading={busy} />}
    >
      <AppText variant="caption" tone="secondary">
        {t('report.pick')}
      </AppText>
      <View style={styles.reasons}>
        {REPORT_REASONS.map((r) => (
          <Chip key={r} label={t(`report.reasons.${r}`)} selected={reason === r} onPress={() => setReason(r)} />
        ))}
      </View>
      <View>
        <TextField
          value={note}
          onChangeText={setNote}
          placeholder={t('report.note')}
          maxLength={REPORT_NOTE_MAX}
          multiline
          editable={!busy}
          style={styles.note}
        />
      </View>
      <AppText variant="small" tone="secondary">
        {t('report.privacy')}
      </AppText>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  note: { minHeight: 84, textAlignVertical: 'top' },
});
