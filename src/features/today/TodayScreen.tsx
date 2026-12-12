import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AlertTriangle, Clock, Fish } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '@/components/app/language-switch';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { currentLocale } from '@/i18n';
import { plansApi } from '@/services/api/plans';
import type { ConversationSummary } from '@/services/api/plan-types';
import { watchesApi, type TodayData } from '@/services/api/watches';
import { Spacing, useTheme } from '@/theme';
import { daysAgo } from '@/utils/dates';
import { openLink } from '../plan/Markdown';
import { useStartPlan } from '../plan/useStartPlan';
import { HeroArt } from './HeroArt';
import { SpotCard } from './SpotCard';

export const STARTERS = [
  { water: 'Green River', fish: 'Coho', text: 'I want to fish for coho at the Green River near Auburn tomorrow' },
  { water: 'Cowlitz River', fish: 'Steelhead', text: 'Steelhead at the Cowlitz River tomorrow, bank fishing' },
  { water: 'Lake Washington', fish: 'Trout', text: 'Trout fishing at Lake Washington this weekend from shore' },
  { water: 'Westport', fish: 'Surfperch', text: 'Surfperch at Westport tomorrow' },
];

export function TodayScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const startPlan = useStartPlan();
  const [data, setData] = useState<TodayData | null>(null);
  const [recent, setRecent] = useState<ConversationSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [today, items] = await Promise.all([watchesApi.today(), plansApi.list().catch(() => [] as ConversationSummary[])]);
      setData(today);
      setRecent(items.slice(0, 3));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const open = (cid: string) => router.push({ pathname: '/spot/[id]', params: { id: cid } });
  const ago = (u: number) => {
    const d = daysAgo(u);
    return d === 0 ? t('common.today') : d === 1 ? t('common.yesterday') : t('common.daysAgo', { count: d });
  };

  return (
    <Screen
      header={<NavHeader title={t('today.title')} right={<LanguageSwitch />} />}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
    >
      <AppText variant="caption" tone="accent">
        {new Date().toLocaleDateString(currentLocale(), { weekday: 'long', month: 'long', day: 'numeric' })}
      </AppText>
      {error && !data ? <ErrorView message={error} onRetry={load} /> : null}
      {!data && !error ? <LoadingView /> : null}
      {data ? (
        <>
          {data.watches.length ? (
            <>
              <SectionTitle
                title={t('today.following')}
                right={
                  <AppText variant="caption" tone="accent" onPress={() => router.push('/following')} accessibilityRole="link">
                    {t('today.seeAll')} ›
                  </AppText>
                }
              />
              {data.watches.map((w) => (
                <SpotCard key={w.id} watch={w} onPress={() => open(w.conversation_id)} />
              ))}
            </>
          ) : (
            <Card style={styles.hero}>
              <HeroArt />
              <AppText variant="h2" style={styles.center}>
                {t('today.emptyTitle')}
              </AppText>
              <AppText tone="secondary" style={styles.center}>
                {t('today.emptyText')}
              </AppText>
              <Button label={t('today.makePlan')} onPress={() => router.back()} />
            </Card>
          )}
          {!data.watches.length && recent.length ? (
            <>
              <SectionTitle title={t('today.recent')} />
              <RowGroup>
                {recent.map((r) => (
                  <RowItem key={r.id} title={r.title} subtitle={ago(r.updated)} icon={<Clock size={18} color={colors.textSecondary} />} onPress={() => open(r.id)} />
                ))}
              </RowGroup>
            </>
          ) : null}
          {!data.watches.length && !recent.length ? (
            <>
              <SectionTitle title={t('today.tryOne')} />
              <View style={styles.grid}>
                {STARTERS.map((s) => (
                  <Card key={s.water} style={styles.starter} onPress={() => startPlan(s.text)} accessibilityLabel={`${s.water} ${s.fish}`}>
                    <Fish size={20} color={colors.accentText} />
                    <AppText variant="body">{s.water}</AppText>
                    <AppText variant="small" tone="secondary">
                      {s.fish}
                    </AppText>
                  </Card>
                ))}
              </View>
            </>
          ) : null}
          {data.notices.length || data.statewide?.count ? (
            <>
              <SectionTitle title={t('today.worthKnowing')} />
              <RowGroup>
                {data.notices.map((n) => (
                  <RowItem
                    key={n.conversation_id + n.water}
                    tone="warn"
                    icon={<AlertTriangle size={18} color={colors.warn} />}
                    title={t('today.noticeTitle', { water: n.water, count: n.count })}
                    subtitle={t('today.noticeSub')}
                    onPress={() => open(n.conversation_id)}
                  />
                ))}
                {data.statewide?.count ? (
                  <RowItem
                    tone="warn"
                    icon={<AlertTriangle size={18} color={colors.warn} />}
                    title={t('today.statewide', { count: data.statewide.count })}
                    subtitle="WDFW"
                    onPress={() => openLink(data.statewide?.url)}
                  />
                ) : null}
              </RowGroup>
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.sm + 4, paddingVertical: Spacing.lg },
  center: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  starter: { flexBasis: '47%', flexGrow: 1, gap: 4 },
});
