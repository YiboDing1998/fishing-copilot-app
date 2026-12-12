import { currentLanguage } from '@/i18n';

/** Picks the English or Chinese half of an [en, zh] pair. */
export function bi(pair: readonly [string, string]): string {
  return currentLanguage() === 'zh' ? pair[1] : pair[0];
}
