import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { QuotaEstimate } from '@/components/app/quota-estimate';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { currentLocale } from '@/i18n';
import type { JobState, PlanTab } from '@/services/api/plan-types';
import { isoDate } from '@/utils/dates';

type Props = { tab: PlanTab; state: JobState; onUpdate?: (date: string, tabs: PlanTab[]) => Promise<void> };

/** On top of a tab: when it was last checked, what is wrong with it if anything, and a button that updates only it. */
export function TabUpdate({ tab, state, onUpdate }: Props) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const status = state.tab_status?.[tab];
  const date = state.trip?.date;
  const update = onUpdate && date && date >= isoDate(new Date()) ? () => onUpdate(date, [tab]) : null;
  if (!status && !update) return null;
  const at = status?.checked_at
    ? new Date(status.checked_at * 1000).toLocaleString(currentLocale(), { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
  const run = async () => {
    if (!update) return;
    setBusy(true);
    await update();
    setBusy(false);
  };
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <View style={styles.words}>
          {at ? (
            <AppText variant="small" tone="secondary">
              {t('tabUpdate.checked', { at })}
            </AppText>
          ) : null}
          {status && status.status !== 'current' ? (
            <AppText variant="small" style={styles.warn}>
              {t(`tabUpdate.${status.status}`, { reason: status.reason })}
            </AppText>
          ) : null}
        </View>
        {update ? <Button small variant="secondary" label={t(`tabUpdate.go.${tab}`)} onPress={() => void run()} loading={busy} /> : null}
      </View>
      {update ? <QuotaEstimate activity="tab_update" tab={tab} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  words: { flex: 1, gap: 2 },
  warn: { color: '#F3D89A' },
});
