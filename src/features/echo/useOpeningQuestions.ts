import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { dialog } from '@/components/ui/dialog';
import { feedbackApi } from '@/services/api/feedback';
import { useAuthStore } from '@/stores/authStore';

/**
 * What the app asks when it opens, one at most: whether to sign in (this phone has an account but opened as a guest), or
 * for feedback when the server says so. `ready`: the reminders guide is not showing; a phone shows one window at a time.
 */
export function useOpeningQuestions(ready: boolean) {
  const { t } = useTranslation();
  const asked = useRef(false);
  useEffect(() => {
    if (!ready || asked.current) return;
    const ask = async () => {
      asked.current = true;
      if (useAuthStore.getState().offerSignIn) {
        useAuthStore.setState({ offerSignIn: false });
        return dialog(t('guest.hasAccount'), t('guest.hasAccountText'), [
          { text: t('auth.signIn'), onPress: () => router.push({ pathname: '/account', params: { mode: 'signin' } }) },
          { text: t('guest.goOn'), style: 'cancel' },
        ]);
      }
      if ((await feedbackApi.popup()) !== 'feedback') return;
      dialog(t('feedback.ask'), t('feedback.askText'), [
        { text: t('feedback.title'), onPress: () => router.push({ pathname: '/feedback', params: { entry: 'popup' } }) },
        { text: t('guest.later'), style: 'cancel' },
      ]);
      await feedbackApi.popupSeen();
    };
    // The guide slides away first: iOS does not open a window while another is closing.
    const id = setTimeout(() => ask().catch(() => undefined), 700);
    return () => clearTimeout(id);
  }, [ready, t]);
}
