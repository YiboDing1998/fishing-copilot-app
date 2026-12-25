import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { NavHeader } from '@/components/ui/nav-header';
import { EmptyView } from '@/components/ui/state-views';
import { Backdrop } from '@/theme';

/** Instead of another angler's post or page (an old link or notification) while the community is closed. */
export function ComingSoon() {
  const { t } = useTranslation();
  return (
    <Backdrop style={styles.root}>
      <NavHeader line title={t('soon.title')} />
      <View style={styles.text}>
        <EmptyView title={t('soon.title')} text={t('soon.text')} />
      </View>
    </Backdrop>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 }, text: { paddingHorizontal: 24 } });
