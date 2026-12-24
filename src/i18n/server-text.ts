import { currentLanguage } from './index';
import { translateText } from './server-zh';

/**
 * Text the server writes in English (a status reason, a gap, an error), in Chinese when the app is in Chinese, the
 * way the web app shows it. Text it has no entry for is returned as it is.
 */
export function serverText(text: string | null | undefined): string {
  if (!text) return text ?? '';
  return currentLanguage() === 'zh' ? translateText(text) : text;
}
