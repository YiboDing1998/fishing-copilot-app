import React, { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { dialog } from '@/components/ui/dialog';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { FEEDBACK_MAX, feedbackApi, type FeedbackEntry } from '@/services/api/feedback';

/** Feedback to the team, in the angler's own words. A failed send keeps them on the page. */
export function FeedbackScreen() {
  const { t } = useTranslation();
  const entry = useLocalSearchParams<{ entry?: FeedbackEntry }>().entry ?? 'settings';
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A retry of the same words has the same number; changed words are a new message.
  const last = useRef({ text: '', id: '' });

  const send = async () => {
    const words = text.trim();
    if (last.current.text !== words) last.current = { text: words, id: Crypto.randomUUID() };
    setBusy(true);
    setError(null);
    try {
      await feedbackApi.send(words, entry, last.current.id);
      router.back();
      dialog(t('feedback.thanks'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<NavHeader title={t('feedback.title')} />}>
      <AppText tone="secondary">{t('feedback.lead')}</AppText>
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t('feedback.hint')}
        accessibilityLabel={t('feedback.title')}
        maxLength={FEEDBACK_MAX}
        multiline
        error={error ?? undefined}
        style={styles.text}
      />
      <Button label={t('common.send')} onPress={() => void send()} loading={busy} disabled={!text.trim()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ text: { minHeight: 160, textAlignVertical: 'top' } });
