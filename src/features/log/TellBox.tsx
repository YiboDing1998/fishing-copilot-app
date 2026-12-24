import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { useVoiceInput } from '@/components/app/voice-input';
import { AppText } from '@/components/ui/app-text';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { TRANSCRIPT_MAX, type Learning } from '@/services/api/catch-records';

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
      <AppText variant="small" tone="secondary">
        {t('tell.ask')}
      </AppText>
      {/* its own box: the field takes the free space of its parent, and the button would slide over it */}
      <View>
        <TextField value={words} onChangeText={onWords} placeholder={t('tell.hint')} multiline maxLength={TRANSCRIPT_MAX} style={styles.words} />
      </View>
      <View style={styles.row}>{voice.bar ?? voice.button}</View>
      <View style={styles.row}>
        {(['kept', 'released'] as const).map((k) => (
          <Chip key={k} label={t(`tell.${k}`)} selected={kept === k} onPress={() => onKept(kept === k ? null : k)} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({ words: { minHeight: 88, textAlignVertical: 'top' }, row: { flexDirection: 'row', gap: 8 } });
