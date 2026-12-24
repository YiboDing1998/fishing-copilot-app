import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { useVoiceInput } from '@/components/app/voice-input';
import { FormInput } from '@/components/ui/form-input';
import { TRANSCRIPT_MAX, type Learning } from '@/services/api/catch-records';
import { Hint, Pick } from './fields';

type Props = {
  words: string;
  onWords: (v: string) => void;
  kept: Learning['kept'];
  onKept: (v: Learning['kept']) => void;
  voice: ReturnType<typeof useVoiceInput>;
};

/** How it was fished, said out loud or typed. The caller owns the recording, so that it outlives a change of step. */
export function TellBox({ words, onWords, kept, onKept, voice }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <Hint>{t('tell.ask')}</Hint>
      <FormInput value={words} onChangeText={onWords} placeholder={t('tell.hint')} multiline maxLength={TRANSCRIPT_MAX} style={styles.words} />
      <View style={styles.row}>{voice.bar ?? voice.button}</View>
      <View style={styles.row}>
        {(['kept', 'released'] as const).map((k) => (
          <Pick key={k} label={t(`tell.${k}`)} on={kept === k} onPress={() => onKept(kept === k ? null : k)} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({ words: { minHeight: 88 }, row: { flexDirection: 'row', gap: 8 } });
