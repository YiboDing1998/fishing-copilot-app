import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { needsAccount, showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import type { RetryStep } from '@/services/api/plan-types';
import { DoneAction } from './JobViews';

type Props = {
  problem: RetryStep;
  /** What Echo had already done for the user before the answer failed: it stays done, so it stays on the page. */
  done?: { text: string; link?: string }[];
  /** Tries the step again; a refusal is thrown. */
  onRetry: () => Promise<void>;
};

/**
 * A step the server gave up on after its own second try (the web app's job_buttons.js retryPanel): the server's
 * message, what was done before it failed, and the server's button. Only a tap tries again: opening the page, a poll
 * or a reload never does. The message and the label come from the server in the language of the request.
 */
export function RetryPanel({ problem, done = [], onRetry }: Props) {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState('');
  const press = async () => {
    setBusy(true); // one tap, one try: the server refuses a second one for the same token
    setRefused('');
    try {
      await onRetry();
    } catch (err) {
      // Out of allowance as a guest: the same dialog as for a new question. Anything else: the server's words, here.
      if (needsAccount(err)) showError(err);
      else setRefused((err as Error).message);
    }
    setBusy(false);
  };
  return (
    <View style={styles.box}>
      <AppText tone="bad">{refused || problem.message}</AppText>
      {done.map((a) => (
        <DoneAction key={a.text} text={a.text} link={a.link} />
      ))}
      <Button label={problem.label} onPress={() => void press()} variant="secondary" small loading={busy} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  button: { alignSelf: 'flex-start' },
});
