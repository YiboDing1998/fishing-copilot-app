import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';

/**
 * Terms of use or the privacy policy (/settings/legal/terms, /settings/legal/privacy). The text is in the locale
 * files. It is the beta's plain-language version, written from what the app and server do today: have it reviewed,
 * and add who operates the service and how to reach them, before a store release.
 */
export function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const { t } = useTranslation();
  const which = doc === 'privacy' ? 'privacy' : 'terms';
  const sections = t(`settings.legal.${which}.sections`, { returnObjects: true }) as { h: string; p: string }[];

  return (
    <Screen header={<NavHeader title={t(`settings.legal.${which}.title`)} />}>
      <AppText variant="small" tone="secondary">
        {t('settings.legal.updated')}
      </AppText>
      {sections.map((section) => (
        <Card key={section.h} title={section.h}>
          <AppText>{section.p}</AppText>
        </Card>
      ))}
    </Screen>
  );
}
