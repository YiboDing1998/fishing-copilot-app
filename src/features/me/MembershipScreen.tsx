import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { quotaApi } from '@/services/api/quota';

/** What a membership will cost and cover. A placeholder: nothing can be bought until payment is decided (owner 12/24). */
export function MembershipScreen() {
  const { t } = useTranslation();
  const { data: plans, error } = useQuery({ queryKey: ['quota', 'memberships'], queryFn: quotaApi.memberships });
  return (
    <Screen header={<NavHeader line title={t('membership.title')} />}>
      <AppText tone="secondary">{t('membership.lead')}</AppText>
      {error ? <AppText>{error.message}</AppText> : null}
      <RowGroup>
        {(plans ?? []).map((p) => (
          <RowItem
            key={p.id}
            title={t('membership.price', { price: Number.isInteger(p.price_usd) ? p.price_usd : p.price_usd.toFixed(2), days: p.days })}
            subtitle={t('membership.covers', { count: p.dashboards })}
          />
        ))}
      </RowGroup>
    </Screen>
  );
}
