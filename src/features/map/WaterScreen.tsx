import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, ExternalLink } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { currentLanguage } from '@/i18n';
import { mapApi, type BaitStat, type WaterDetail } from '@/services/api/map';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Spacing, useTheme } from '@/theme';
import { cmToIn } from '../collection/catch-form';
import { openLink } from '../plan/Markdown';
import { STATES } from '../plan/NewPlanScreen';
import { useStartPlan } from '../plan/useStartPlan';

const STATE_NAMES: Record<string, string> = { WA: 'Washington', OR: 'Oregon', CA: 'California', TX: 'Texas', FL: 'Florida' };
const BITE_TONE = { great: 'go', good: 'go', fair: 'ok', poor: 'muted' } as const;

/** A water's page: bite now, advisories, numbers, species caught, last stocking, best baits, sources. */
export function WaterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const inches = useResearchPrefs((s) => s.tempUnit === 'F');
  const startPlan = useStartPlan();
  const [water, setWater] = useState<WaterDetail | null>(null);
  const [baits, setBaits] = useState<BaitStat[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [w, b] = await Promise.all([mapApi.water(id), mapApi.baits(id).catch(() => ({ data: [] }))]);
      setWater(w);
      setBaits(b.data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const stateName = water ? STATE_NAMES[water.state] : undefined;
  const canPlan = !!stateName && STATES.some((s) => s.name === stateName);
  const plan = async () => {
    if (!water || !stateName) return;
    setBusy(true);
    const text =
      currentLanguage() === 'zh' ? `我想去 ${stateName} 的 ${water.name} 钓鱼，帮我做个计划。` : `Plan a fishing trip to ${water.name}, ${stateName}.`;
    await startPlan(text, { state: stateName, location: water.name, forcePlan: true });
    setBusy(false);
  };
  const length = (cm: number) => (inches ? `${cmToIn(cm).toFixed(1)}″` : `${cm.toFixed(0)} cm`);

  return (
    <Screen header={<NavHeader title={water?.name ?? t('map.water')} subtitle={water ? [t(`map.kind.${water.kind}`), water.county, water.state].filter(Boolean).join(' · ') : undefined} />} onRefresh={load}>
      {error && !water ? <ErrorView message={error} onRetry={load} /> : null}
      {!water && !error ? <LoadingView /> : null}
      {water ? (
        <>
          {water.advisories.map((a) => (
            <Card key={a.id} onPress={() => openLink(a.source_url)} style={{ borderColor: a.severity === 'danger' ? colors.bad : colors.warn }}>
              <View style={styles.row}>
                <AlertTriangle size={18} color={a.severity === 'danger' ? colors.bad : colors.warn} />
                <AppText variant="h3" style={styles.flex}>
                  {a.title}
                </AppText>
                <ExternalLink size={16} color={colors.textSecondary} />
              </View>
              {a.body ? <AppText tone="secondary">{a.body}</AppText> : null}
            </Card>
          ))}

          <View style={styles.stats}>
            {water.bite ? (
              <Card style={styles.stat}>
                <AppText variant="tiny" tone="secondary">
                  {t('map.biteNow')}
                </AppText>
                <AppText variant="h1">{water.bite.score}</AppText>
                <Badge label={t(`map.biteLabel.${water.bite.label}`)} tone={BITE_TONE[water.bite.label]} />
              </Card>
            ) : null}
            <Card style={styles.stat}>
              <AppText variant="tiny" tone="secondary">
                {t('map.catchesLabel')}
              </AppText>
              <AppText variant="h1">{water.stats.catches_count}</AppText>
              <AppText variant="small" tone="secondary">
                {t('map.anglers', { count: water.stats.anglers_count })}
              </AppText>
            </Card>
            <Card style={styles.stat}>
              <AppText variant="tiny" tone="secondary">
                {t('map.bigFish')}
              </AppText>
              <AppText variant="h1">{water.stats.big_fish_count}</AppText>
              <AppText variant="small" tone="secondary">
                {t('map.new7d', { count: water.stats.new_catches_7d })}
              </AppText>
            </Card>
          </View>
          {water.bite ? (
            <AppText variant="small" tone="secondary">
              {t('map.biteNote')}
            </AppText>
          ) : null}

          {canPlan ? <Button label={t('map.planHere')} onPress={() => void plan()} loading={busy} /> : null}
          {water.description ? <AppText>{water.description}</AppText> : null}

          {water.top_species.length ? (
            <>
              <SectionTitle title={t('map.species')} />
              <Card>
                {water.top_species.map((s) => (
                  <View key={s.species.id} style={styles.line}>
                    <AppText style={styles.flex}>{s.species.name}</AppText>
                    {s.best_length_cm ? (
                      <AppText variant="small" tone="secondary">
                        {t('map.best', { length: length(s.best_length_cm) })}
                      </AppText>
                    ) : null}
                    <AppText variant="small">{s.catches_count}</AppText>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          {water.last_stocking ? (
            <Card title={t('map.stocked')}>
              <AppText>
                {t('map.stockedText', {
                  count: water.last_stocking.fish_count,
                  species: water.last_stocking.species.name,
                  date: water.last_stocking.stocked_on,
                })}
              </AppText>
            </Card>
          ) : null}

          {baits.length ? (
            <>
              <SectionTitle title={t('map.baits')} />
              <Card>
                {baits.map((b) => (
                  <View key={b.bait.id} style={styles.line}>
                    <AppText style={styles.flex}>{b.bait.name}</AppText>
                    <AppText variant="small" tone="secondary">
                      {Math.round(b.share * 100)}%
                    </AppText>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          {water.access ? (
            <AppText variant="small" tone="secondary">
              {t('map.access', { count: water.access.spots_count })}
              {water.access.has_boat_launch ? ` · ${t('map.boatLaunch')}` : ''}
            </AppText>
          ) : null}
          {water.attribution.length ? (
            <AppText variant="tiny" tone="secondary">
              {t('map.sources')}{' '}
              {water.attribution.map((a, i) => (
                <AppText key={a.url} variant="tiny" tone="accent" onPress={() => openLink(a.url)}>
                  {i ? ', ' : ''}
                  {a.name}
                </AppText>
              ))}
            </AppText>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', gap: Spacing.sm },
  stat: { flex: 1, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 6 },
});
