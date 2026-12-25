import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { languagePreference, setLanguage, type LanguagePreference } from '@/i18n';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { useTheme, type ThemeMode } from '@/theme';

const THEMES: ThemeMode[] = ['system', 'light', 'dark'];
// A language is named in itself, so someone who landed in the wrong one can still find theirs.
const LANGUAGES: { value: LanguagePreference; name?: string }[] = [{ value: 'system' }, { value: 'zh', name: '中文' }, { value: 'en', name: 'English' }];
const UNITS = ['F', 'C'] as const;

/** Appearance & display: light or dark, the app's language, the temperature unit. All three are kept on this phone. */
export function AppearanceScreen() {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  // Kept here as well: "follow the phone" and the phone's own language look the same to i18next, so nothing re-renders.
  const [language, setShownLanguage] = useState(languagePreference);
  const tempUnit = useResearchPrefs((s) => s.tempUnit);
  const setTempUnit = useResearchPrefs((s) => s.setTempUnit);

  return (
    <Screen header={<NavHeader title={t('settings.appearance.title')} />}>
      <SectionTitle title={t('settings.appearance.theme')} />
      <RowGroup>
        {THEMES.map((mode) => (
          <RowItem key={mode} title={t(`settings.appearance.themeMode.${mode}`)} selected={themeMode === mode} onPress={() => setThemeMode(mode)} />
        ))}
      </RowGroup>
      <SectionTitle title={t('settings.appearance.language')} />
      <RowGroup>
        {LANGUAGES.map((l) => (
          <RowItem
            key={l.value}
            title={l.name ?? t('settings.appearance.followPhone')}
            selected={language === l.value}
            onPress={() => {
              setLanguage(l.value);
              setShownLanguage(l.value);
            }}
          />
        ))}
      </RowGroup>
      <SectionTitle title={t('settings.appearance.temperature')} />
      <RowGroup>
        {UNITS.map((unit) => (
          <RowItem key={unit} title={t(`settings.appearance.unit.${unit}`)} selected={tempUnit === unit} onPress={() => setTempUnit(unit)} />
        ))}
      </RowGroup>
    </Screen>
  );
}
