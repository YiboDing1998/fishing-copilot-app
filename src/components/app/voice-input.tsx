import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Crypto from 'expo-crypto';
import { Mic } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { dialog } from '@/components/ui/dialog';
import { MAX_SECONDS, voiceApi, type VoicePurpose } from '@/services/api/voice';
import { localFile } from '@/services/upload-file';
import { Skin, useTheme, round } from '@/theme';
import { showError } from './show-error';

type Take = { uri: string; id: string };

/**
 * Speaking instead of typing: records up to three minutes and hands over the words, which the caller puts in its box to
 * be checked and sent. A failed one keeps the recording until it is tried again or dropped. `button` and `bar` are placed
 * by the caller; `bar` (while recording, working or failed) takes the place of the box.
 */
export function useVoiceInput(purpose: VoicePurpose, onText: (text: string) => void): { button: React.ReactNode; bar: React.ReactNode } {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const seconds = Math.floor(useAudioRecorderState(recorder, 250).durationMillis / 1000);
  const [state, setState] = useState<'off' | 'recording' | 'working' | 'failed'>('off');
  const take = useRef<Take | null>(null);
  const [problem, setProblem] = useState('');

  const start = async () => {
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) return dialog(t('voice.noMic'));
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setState('recording');
    } catch (err) {
      showError(err);
    }
  };
  const stop = async () => {
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
  };
  const transcribe = async () => {
    if (!take.current) return;
    setState('working');
    try {
      const text = await voiceApi.transcribe(await localFile(take.current.uri, 'voice.m4a'), purpose, take.current.id);
      take.current = null;
      setState('off');
      onText(text);
    } catch (err) {
      setProblem((err as Error).message);
      setState('failed');
    }
  };
  const finish = async () => {
    setState('working');
    await stop().catch(() => undefined); // what was recorded until then is still worth trying
    take.current = recorder.uri ? { uri: recorder.uri, id: Crypto.randomUUID() } : null;
    if (take.current) await transcribe();
    else setState('off');
  };
  const drop = async () => {
    setState('off');
    take.current = null;
    if (state === 'recording') await stop().catch(() => undefined);
  };
  useEffect(() => {
    if (state !== 'recording') return;
    const id = setTimeout(() => void finish(), MAX_SECONDS * 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one clock for each recording
  }, [state]);

  return {
    button: (
      <Pressable
        onPress={() => void start()}
        accessibilityRole="button"
        accessibilityLabel={t('voice.speak')}
        style={[styles.mic, { backgroundColor: Skin.press }]}
      >
        <Mic size={19} color={Skin.onPress} />
      </Pressable>
    ),
    bar:
      state === 'off' ? null : (
        <View style={styles.bar}>
          {state === 'working' ? <ActivityIndicator color={colors.accent} /> : null}
          {state === 'recording' ? <View style={[styles.dot, { backgroundColor: colors.bad }]} /> : null}
          <AppText variant="small" tone={state === 'failed' ? 'bad' : 'default'} style={styles.words}>
            {state === 'recording'
              ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
              : state === 'working'
                ? t('voice.working')
                : problem}
          </AppText>
          {state !== 'working' ? (
            <Button small variant="ghost" label={t(state === 'failed' ? 'voice.type' : 'common.cancel')} onPress={() => void drop()} />
          ) : null}
          {state === 'recording' ? <Button small label={t('voice.done')} onPress={() => void finish()} /> : null}
          {state === 'failed' ? <Button small label={t('common.retry')} onPress={() => void transcribe()} /> : null}
        </View>
      ),
  };
}

const styles = StyleSheet.create({
  mic: { width: 40, height: 40, borderRadius: round(15), alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  words: { flex: 1 },
});
