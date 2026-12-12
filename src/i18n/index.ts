import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { prefs } from '@/storage';
import en from './locales/en.json';
import zh from './locales/zh.json';

export type AppLanguage = 'en' | 'zh';
const LANGUAGE_KEY = 'language';

/** First launch follows the phone (US market: English unless the phone is set to Chinese). */
function initialLanguage(): AppLanguage {
  const saved = prefs.get(LANGUAGE_KEY);
  if (saved === 'en' || saved === 'zh') return saved;
  return (getLocales()[0]?.languageCode ?? 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

// eslint-disable-next-line import/no-named-as-default-member -- one shared instance, configured here
void i18next.use(initReactI18next).init({
  resources: { en: { translation: en }, zh: { translation: zh } },
  lng: initialLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function setLanguage(lang: AppLanguage): void {
  prefs.set(LANGUAGE_KEY, lang);
  void i18next.changeLanguage(lang); // eslint-disable-line import/no-named-as-default-member
}

export function currentLanguage(): AppLanguage {
  return i18next.language === 'zh' ? 'zh' : 'en';
}

/** Locale tag for Intl date and number formatting. */
export function currentLocale(): string {
  return currentLanguage() === 'zh' ? 'zh-CN' : 'en-US';
}

export default i18next;
