import { router } from 'expo-router';
import { dialog } from '@/components/ui/dialog';
import i18n from '@/i18n';
import type { ApiError } from '@/services/api/api-error';

/** The server wants an account for this (a guest who posts, comments, writes to someone, or has used up the allowance). */
export const needsAccount = (err: unknown) => (err as ApiError).code === 'signup_required';

/** A failed action, in a dialog. When it needs an account, with the way to one: the page underneath keeps what was typed. */
export function showError(err: unknown) {
  const text = (err as Error).message;
  const words = i18n.t(text, { defaultValue: text });
  if (!needsAccount(err)) return dialog(i18n.t('common.error'), words);
  dialog(i18n.t('guest.needed'), words, [
    { text: i18n.t('guest.signUp'), onPress: () => router.push('/account') },
    { text: i18n.t('guest.later'), style: 'cancel' },
  ]);
}
