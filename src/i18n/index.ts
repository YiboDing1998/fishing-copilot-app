import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { prefs } from '@/storage';
import en from './locales/en.json';
import zh from './locales/zh.json';

export type AppLanguage = 'en' | 'zh';
/** What the user picked in Settings: one language, or whatever the phone is set to. */
export type LanguagePreference = AppLanguage | 'system';
const LANGUAGE_KEY = 'language';

/** The phone's language (US market: English unless the phone is set to Chinese). */
function deviceLanguage(): AppLanguage {
  return (getLocales()[0]?.languageCode ?? 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

/** Nothing saved means "follow the phone": a first launch, or the user chose it. */
export function languagePreference(): LanguagePreference {
  const saved = prefs.get(LANGUAGE_KEY);
  return saved === 'en' || saved === 'zh' ? saved : 'system';
}

function initialLanguage(): AppLanguage {
  const pref = languagePreference();
  return pref === 'system' ? deviceLanguage() : pref;
}

// eslint-disable-next-line import/no-named-as-default-member -- one shared instance, configured here
void i18next.use(initReactI18next).init({
  resources: { en: { translation: en }, zh: { translation: zh } },
  lng: initialLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function setLanguage(pref: LanguagePreference): void {
  if (pref === 'system') prefs.remove(LANGUAGE_KEY);
  else prefs.set(LANGUAGE_KEY, pref);
  void i18next.changeLanguage(pref === 'system' ? deviceLanguage() : pref); // eslint-disable-line import/no-named-as-default-member
}

export function currentLanguage(): AppLanguage {
  return i18next.language === 'zh' ? 'zh' : 'en';
}

/** Locale tag for Intl date and number formatting. */
export function currentLocale(): string {
  return currentLanguage() === 'zh' ? 'zh-CN' : 'en-US';
}

export default i18next;
