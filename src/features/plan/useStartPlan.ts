import { useCallback } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import i18n, { currentLanguage } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import { useResearchPrefs } from '@/stores/researchPrefsStore';

type Extra = { state?: string; location?: string; species?: string; date?: string; forcePlan?: boolean };

/** Starts research in a new conversation and opens its spot page, where progress shows. */
export function useStartPlan() {
  const chosen = useResearchPrefs((s) => s.chosen);
  return useCallback(
    async (message: string, extra: Extra = {}) => {
      try {
        const { sources, social } = chosen();
        const res = await plansApi.start({ message, sources, social, language: currentLanguage(), ...extra });
        router.push({ pathname: '/spot/[id]', params: { id: res.conversation_id } });
      } catch (err) {
        const text = (err as Error).message;
        Alert.alert(i18n.t('common.error'), i18n.t(text, { defaultValue: text }));
      }
    },
    [chosen],
  );
}
