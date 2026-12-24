import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLocale } from '@/i18n';
import type { TabStatus } from '@/services/api/plan-types';
import { Skin } from '@/theme';

/** On top of a tab: when it was last checked, and what is wrong with it if anything. Updating is in the card on top of the plan (owner 12/24). */
export function TabChecked({ status, rig }: { status: TabStatus; rig: boolean }) {
  const { t } = useTranslation();
  const at = status.checked_at
    ? new Date(status.checked_at * 1000).toLocaleString(currentLocale(), { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
  return (
    <View style={styles.box}>
      {at ? (
        <AppText variant="small" tone="secondary">
          {t('tabChecked.at', { at })}
        </AppText>
      ) : null}
      {status.status !== 'current' ? (
        <AppText variant="small" style={styles.warn}>
          {t(rig && status.status === 'maybe_outdated' ? 'tabChecked.rig' : `tabChecked.${status.status}`, { reason: status.reason })}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: 2 }, warn: { color: Skin.unsureText } });
