import { currentLanguage } from './index';
import { PATTERNS, ZH } from './server-zh';

/**
 * Text the server writes in English (a status reason, a gap, a note), in Chinese when the app is in Chinese, the
 * way the web app's i18n.js translateText shows it. Text it has no entry for is returned as it is.
 */
export function serverText(text: string | null | undefined): string {
  if (!text) return text ?? '';
  if (currentLanguage() !== 'zh') return text;
  const t = text.trim().replace(/\s+/g, ' ');
  const exact = ZH[t];
  if (exact !== undefined) return exact;
  for (const [re, rep] of PATTERNS) {
    if (!re.test(t)) continue;
    const out = typeof rep === 'string' ? t.replace(re, rep) : t.replace(re, (...m: string[]) => rep(...m));
    if (out !== t) return out;
  }
  return text;
}
