import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { currentLanguage } from '@/i18n';
import type { Candidate, JobState, Regulation } from '@/services/api/plan-types';
import { Block, Fonts, Radius, Spacing } from '@/theme';
import { Bullets, Heading, KeyValue, LinkText, Quote, StatusBadge } from './bits';

/** A rule summary in the reader's language when the server wrote one (official quotes stay as published). */
export function plainRule(reg: Regulation, key: 'species_rule_summary' | 'gear_rules' | 'retention_rules' | 'license_requirements') {
  return (currentLanguage() === 'zh' && reg.in_language?.[key]) || reg[key];
}

const byRank = (a: Candidate, b: Candidate) => (a.rank ?? 99) - (b.rank ?? 99);

export function OverviewTab({ state, onSend }: { state: JobState; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const rec = state.recommendation ?? {};
  const candidates = state.candidates ?? [];
  const primary = candidates.find((c) => c.id === rec.primary_id);
  const alternatives = candidates.filter((c) => c.id !== rec.primary_id).sort(byRank);

  return (
    <View style={styles.stack}>
      {rec.kind === 'species_absent' ? (
        <Card title={t('plan.absentTitle')}>
          {rec.summary ? <AppText>{rec.summary}</AppText> : null}
          <Bullets items={rec.why} />
          <Quote text={rec.evidence?.quote} url={rec.evidence?.url} />
          {rec.options?.length ? (
            <>
              <Heading>{t('plan.whatNext')}</Heading>
              <View style={styles.chips}>
                {rec.options.map((o) => (
                  <Chip key={o} label={o} onPress={() => onSend(o)} />
                ))}
              </View>
            </>
          ) : null}
        </Card>
      ) : primary ? (
        <Card title={t(rec.kind === 'scouting' ? 'plan.scoutingSpot' : 'plan.primarySpot')} right={<StatusBadge status={primary.status} />}>
          <AppText variant="h2">{primary.name}</AppText>
          {primary.description ? <AppText tone="secondary">{primary.description}</AppText> : null}
          {primary.coordinates && primary.place_precision === 'water' ? (
            <>
              <AppText tone="warn">{t('plan.waterOnly')}</AppText>
              <LinkText url={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(primary.name)}`} label={t('plan.findWater')} />
            </>
          ) : primary.coordinates ? (
            <LinkText
              url={`https://www.google.com/maps/search/?api=1&query=${primary.coordinates.latitude},${primary.coordinates.longitude}`}
              label={`${t('plan.openMaps')} · ${primary.coordinates.latitude.toFixed(4)}, ${primary.coordinates.longitude.toFixed(4)}`}
            />
          ) : null}
          <View style={styles.window}>
            <AppText variant="small" style={styles.windowLabel}>
              {t('plan.bestWindow')}
            </AppText>
            <AppText style={styles.windowTime}>{rec.window ? `${rec.window.start} – ${rec.window.end}` : t('plan.noWindow')}</AppText>
            {rec.window?.reason ? (
              <AppText variant="small" style={styles.windowWhy}>
                {rec.window.reason}
              </AppText>
            ) : null}
          </View>
          {rec.why?.length ? <Heading>{t('plan.whyHere')}</Heading> : null}
          <Bullets items={rec.why} />
          {primary.regulation ? (
            <>
              <KeyValue label={t('plan.rules')} value={plainRule(primary.regulation, 'species_rule_summary')} />
              <KeyValue label={t('plan.gear')} value={plainRule(primary.regulation, 'gear_rules')} />
              <KeyValue label={t('plan.license')} value={plainRule(primary.regulation, 'license_requirements')} />
            </>
          ) : null}
          <Bullets items={primary.conditions?.hazards} tone="bad" />
          <Bullets items={primary.conditions?.cautions} tone="warn" />
          {rec.tips?.length ? <Heading>{t('plan.tips')}</Heading> : null}
          <Bullets items={rec.tips} />
        </Card>
      ) : state.recommendation ? (
        <Card title={t('plan.checkedSpots')}>
          {rec.summary ? <AppText>{rec.summary}</AppText> : null}
          {[...candidates].sort(byRank).map((c) => (
            <View key={c.id} style={styles.alt}>
              <View style={styles.altHead}>
                <AppText variant="body" style={styles.flex}>
                  {c.name}
                </AppText>
                <StatusBadge status={c.status} />
              </View>
              {c.status_reason ? (
                <AppText variant="small" tone="secondary">
                  {c.status_reason}
                </AppText>
              ) : null}
            </View>
          ))}
          {rec.options?.length ? (
            <View style={styles.chips}>
              {rec.options.map((o) => (
                <Chip key={o} label={o} onPress={() => onSend(o)} />
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}

      {primary && alternatives.length ? (
        <Card title={t('plan.alternatives')}>
          {alternatives.map((c) => (
            <View key={c.id} style={styles.alt}>
              <View style={styles.altHead}>
                <AppText variant="body" style={styles.flex}>
                  #{c.rank ?? '–'} {c.name}
                </AppText>
                <StatusBadge status={c.status} />
              </View>
              {rec.alternative_notes?.[c.id] || c.status_reason ? (
                <AppText variant="small" tone="secondary">
                  {rec.alternative_notes?.[c.id] || c.status_reason}
                </AppText>
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}

      {state.gaps?.length ? (
        <Card title={t('plan.gaps')}>
          <Bullets items={state.gaps} tone="warn" />
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  // The best hours sit on the cobalt block, as on the plan card.
  window: { borderRadius: Radius.lg, padding: Spacing.md - 2, gap: 2, backgroundColor: Block.cobalt },
  windowLabel: { color: '#FFFFFF', fontFamily: Fonts.bold },
  windowTime: { color: '#FFFFFF', fontFamily: Fonts.black, fontSize: 24, lineHeight: 29, letterSpacing: -0.5 },
  windowWhy: { color: '#FFFFFF', opacity: 0.86 },
  alt: { gap: 4, paddingVertical: 4 },
  altHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
});
