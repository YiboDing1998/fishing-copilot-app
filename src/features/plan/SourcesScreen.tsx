import React from 'react';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SOURCES, useResearchPrefs } from '@/stores/researchPrefsStore';

/** Where research looks for reports. Official state rules are always checked, whatever is off here. */
export function SourcesScreen() {
  const { t } = useTranslation();
  const enabled = useResearchPrefs((s) => s.enabled);
  const toggle = useResearchPrefs((s) => s.toggle);
  return (
    <Screen header={<NavHeader title={t('sources.title')} />}>
      <AppText tone="secondary">{t('sources.intro')}</AppText>
      <RowGroup>
        {SOURCES.map((s) => (
          <RowItem
            key={s.key}
            title={t(`sources.${s.key}.title`)}
            subtitle={t(`sources.${s.key}.sub`)}
            value={enabled.includes(s.key)}
            onValueChange={() => toggle(s.key)}
          />
        ))}
      </RowGroup>
    </Screen>
  );
}
