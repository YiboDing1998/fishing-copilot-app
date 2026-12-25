import React from 'react';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { PHOTO_CREDITS } from '../collection/data/species-art';
import licenses from './licenses.json';

/**
 * Credits: where the data and the fish photos come from, the fonts, and the open-source packages in the app.
 * licenses.json lists the packages in package.json's dependencies by name and licence (scripts/licenses.mjs writes
 * it; a test fails when one is missing). Each row opens the package's page, where the full licence text is.
 */
export function CreditsScreen() {
  const { t } = useTranslation();
  return (
    <Screen header={<NavHeader title={t('settings.credits.title')} />}>
      <SectionTitle title={t('settings.credits.data')} />
      <Card>
        <AppText>{t('settings.credits.dataText')}</AppText>
      </Card>
      <SectionTitle title={t('settings.credits.photos')} />
      <Card>
        <AppText variant="small">{PHOTO_CREDITS}</AppText>
      </Card>
      <SectionTitle title={t('settings.credits.fonts')} />
      <Card>
        <AppText>{t('settings.credits.fontsText')}</AppText>
      </Card>
      <SectionTitle title={t('settings.credits.code')} />
      <RowGroup>
        {licenses.map((pkg) => (
          <RowItem key={pkg.name} title={pkg.name} subtitle={pkg.license} onPress={() => void WebBrowser.openBrowserAsync(pkg.url)} />
        ))}
      </RowGroup>
    </Screen>
  );
}
