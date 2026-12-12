import React, { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Clock, Search } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { TextField } from '@/components/ui/text-field';
import { plansApi } from '@/services/api/plans';
import type { ConversationSummary } from '@/services/api/plan-types';
import { useTheme } from '@/theme';
import { daysAgo } from '@/utils/dates';

export function HistoryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (q: string) => {
    try {
      setItems(await plansApi.list(q));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(query);
      // Reload on focus only; typing is handled by the debounced effect below.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );
  useEffect(() => {
    const id = setTimeout(() => void load(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query, load]);

  const ago = (u: number) => {
    const d = daysAgo(u);
    return d === 0 ? t('common.today') : d === 1 ? t('common.yesterday') : t('common.daysAgo', { count: d });
  };

  return (
    <Screen header={<NavHeader title={t('history.title')} />}>
      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t('history.search')}
        autoCorrect={false}
        accessibilityLabel={t('history.search')}
      />
      {error && !items ? <ErrorView message={error} onRetry={() => load(query)} /> : null}
      {!items && !error ? <LoadingView /> : null}
      {items && !items.length ? (
        <EmptyView title={t(query ? 'history.noMatch' : 'history.empty')} />
      ) : null}
      {items?.length ? (
        <RowGroup>
          {items.map((r) => (
            <RowItem
              key={r.id}
              title={r.title}
              subtitle={ago(r.updated)}
              icon={query ? <Search size={18} color={colors.textSecondary} /> : <Clock size={18} color={colors.textSecondary} />}
              onPress={() => router.push({ pathname: '/spot/[id]', params: { id: r.id } })}
            />
          ))}
        </RowGroup>
      ) : null}
    </Screen>
  );
}
