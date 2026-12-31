import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import i18n, { currentLanguage } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import { useResearchPrefs } from '@/stores/researchPrefsStore';

type Extra = { state?: string; location?: string; species?: string; date?: string; forcePlan?: boolean };

/**
 * Starts research in a new conversation and opens its spot page, where progress shows. Resolves true once it started.
 * A second tap while the first is on its way does nothing: every start is a plan and a paid research run.
 */
export function useStartPlan() {
  const chosen = useResearchPrefs((s) => s.chosen);
  const starting = useRef(false);
  return useCallback(
    async (message: string, extra: Extra = {}) => {
      if (starting.current) return false;
      starting.current = true;
      try {
        const { sources, social } = chosen();
        const res = await plansApi.start({ message, sources, social, language: currentLanguage(), ...extra });
        router.push({ pathname: '/spot/[id]', params: { id: res.conversation_id } });
        return true;
      } catch (err) {
        const text = (err as Error).message;
        Alert.alert(i18n.t('common.error'), i18n.t(text, { defaultValue: text }));
        return false;
      } finally {
        starting.current = false;
      }
    },
    [chosen],
  );
}
