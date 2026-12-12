import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import type { JobState } from '@/services/api/plan-types';
import { Spacing } from '@/theme';
import { LinkText, Quote } from './bits';

const OUTCOME_TONE = { success: 'ok', failure: 'bad', mixed: 'warn' } as const;
const FILTERS = ['all', 'recent', 'this_season', 'historical'] as const;
const PLATFORM: Record<string, string> = { reddit: 'Reddit', youtube: 'YouTube', facebook: 'Facebook', web: 'Web' };

export function ReportsTab({ state }: { state: JobState }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const digest = state.social_digest;
  const relevant = (digest?.posts ?? []).filter((p) => p.relevant);
  const reports = [...(state.reports ?? [])]
    .sort((a, b) => String(b.posted_date).localeCompare(String(a.posted_date)))
    .filter((r) => filter === 'all' || r.category === filter);

  return (
    <View style={styles.stack}>
      {relevant.length ? (
        <Card title={t('reports.saying')}>
          {digest?.overall ? <AppText>{digest.overall}</AppText> : null}
          {relevant.map((p, i) => (
            <View key={i} style={styles.post}>
              <View style={styles.row}>
                <Badge label={PLATFORM[p.platform ?? ''] ?? p.platform ?? ''} />
                <AppText variant="small" tone="secondary">
                  {p.posted_date || t('reports.dateUnknown')}
                </AppText>
                {p.outcome && p.outcome in OUTCOME_TONE ? (
                  <Badge label={t(`reports.outcome.${p.outcome}`)} tone={OUTCOME_TONE[p.outcome as keyof typeof OUTCOME_TONE]} />
                ) : null}
              </View>
              <AppText>{p.summary || p.title}</AppText>
              {p.url ? <LinkText url={p.url} label={t('reports.openPost')} /> : null}
            </View>
          ))}
        </Card>
      ) : null}

      <AppText variant="h3">{t('reports.catchReports')}</AppText>
      <View style={styles.row}>
        {FILTERS.map((f) => (
          <Chip key={f} label={t(`reports.filter.${f}`)} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </View>
      {reports.length ? (
        reports.map((r, i) => (
          <Card key={i}>
            <AppText variant="small" tone="secondary">
              {[r.posted_date, r.location].filter(Boolean).join(' · ')}
            </AppText>
            {r.technique ? <AppText>{r.technique}</AppText> : null}
            <Quote text={r.quote} url={r.url} />
          </Card>
        ))
      ) : (
        <AppText tone="secondary">{t('reports.none')}</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  post: { gap: 6, paddingVertical: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
