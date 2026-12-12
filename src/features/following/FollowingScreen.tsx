import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { watchesApi, type Watch } from '@/services/api/watches';
import { Spacing } from '@/theme';
import { SpotCard } from '../today/SpotCard';

export function FollowingScreen() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Watch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setItems(await watchesApi.list());
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const unfollow = async (id: string) => {
    try {
      await watchesApi.unfollow(id);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };
  return (
    <Screen header={<NavHeader title={t('following.title')} />} onRefresh={load}>
      <AppText tone="secondary">{t('following.lead')}</AppText>
      {error ? <ErrorView message={error} onRetry={load} /> : null}
      {!items && !error ? <LoadingView /> : null}
      {items && !items.length ? <EmptyView title={t('following.emptyTitle')} text={t('following.empty')} /> : null}
      {items?.map((w) => (
        <View key={w.id} style={styles.item}>
          <SpotCard watch={w} onPress={() => router.push({ pathname: '/spot/[id]', params: { id: w.conversation_id } })} />
          <Button small variant="ghost" label={t('following.unfollow')} onPress={() => unfollow(w.id)} style={styles.unfollow} />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { gap: 2 },
  unfollow: { alignSelf: 'flex-end', marginTop: -Spacing.xs },
});
