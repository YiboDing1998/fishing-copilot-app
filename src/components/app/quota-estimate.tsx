import React from 'react';
import { StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { PlanTab } from '@/services/api/plan-types';
import { quotaApi, type Activity } from '@/services/api/quota';
import { useQuota } from '@/services/queries';

/** Under a button that costs quota: about how much of it (V3 ON-02). Nothing for accounts without a limit. */
export function QuotaEstimate({ activity, tabs = [], left }: { activity: Activity; tabs?: PlanTab[]; left?: boolean }) {
  const { t } = useTranslation();
  const { data: quota } = useQuota();
  const { data: percent } = useQuery({ queryKey: ['quota', 'estimate', activity, ...tabs], queryFn: () => quotaApi.estimate(activity, tabs) });
  if (!quota || quota.unlimited || percent == null) return null;
  return (
    <AppText variant="small" tone="secondary" style={[styles.line, left ? styles.left : null]}>
      {t('quota.estimate', { percent })}
    </AppText>
  );
}

const styles = StyleSheet.create({ line: { textAlign: 'center' }, left: { textAlign: 'left' } });
