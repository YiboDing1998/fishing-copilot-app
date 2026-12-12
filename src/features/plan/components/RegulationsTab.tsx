import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import type { JobState } from '@/services/api/plan-types';
import { Spacing } from '@/theme';
import { Bullets, Heading, KeyValue, LinkText, Quote, StatusBadge } from './bits';
import { plainRule } from './OverviewTab';

const VERIFIED = ['legal_open', 'conditions_ok', 'conditions_risk', 'recommended'];

export function RegulationsTab({ state }: { state: JobState }) {
  const { t } = useTranslation();
  const ordered = [...(state.candidates ?? [])].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  return (
    <View style={styles.stack}>
      <AppText variant="small" tone="secondary">
        {t('regs.intro')}
      </AppText>
      {ordered.map((c) => {
        const r = c.regulation;
        const em = r?.emergency_review;
        const links = [...new Set([r?.reach_url, r?.license_url, r?.emergency_url].filter(Boolean) as string[])];
        return (
          <Card key={c.id} title={`#${c.rank ?? '–'} ${c.name}`} right={<StatusBadge status={c.status} />}>
            {!r ? (
              <AppText tone="secondary">{c.status_reason || t('regs.notChecked')}</AppText>
            ) : (
              <>
                {r.issues?.length && !VERIFIED.includes(c.status ?? '') ? (
                  <>
                    <Heading>{t(r.status === 'closed' ? 'regs.whyClosed' : 'regs.whyUnresolved')}</Heading>
                    <Bullets items={r.issues} tone="warn" />
                  </>
                ) : null}
                <KeyValue label={t('regs.entry')} value={r.reach_name} />
                <Quote text={r.reach_boundaries_quote} url={r.reach_url} />
                <Quote text={r.annual_rule_quote} />
                <KeyValue
                  label={t('regs.season')}
                  value={r.season_on_trip_date === 'catch_and_release' ? t('regs.catchRelease') : r.season_on_trip_date}
                />
                <KeyValue label={t('regs.allowed')} value={plainRule(r, 'species_rule_summary')} />
                <KeyValue label={t('plan.gear')} value={plainRule(r, 'gear_rules')} />
                <KeyValue label={t('regs.retention')} value={plainRule(r, 'retention_rules')} />
                <KeyValue label={t('plan.license')} value={plainRule(r, 'license_requirements')} />
                <Heading>{t('regs.emergency')}</Heading>
                {em?.state === 'reviewed' ? (
                  <>
                    <AppText variant="small" tone="secondary">
                      {t('regs.emergencyCount', { count: em.matches?.length ?? 0 })}
                    </AppText>
                    {(em.matches ?? []).map((m, i) =>
                      m.url ? <LinkText key={i} url={m.url} label={m.title || m.url} /> : <AppText key={i}>{m.title}</AppText>,
                    )}
                  </>
                ) : (
                  <AppText variant="small" tone="warn">
                    {t('regs.emergencyUnread', { reason: em?.reason || em?.state || '?' })}
                  </AppText>
                )}
                <KeyValue label={t('regs.effect')} value={r.emergency_effect} />
                <Quote text={r.emergency_quote} url={r.emergency_url} />
                {links.map((u) => (
                  <LinkText key={u} url={u} />
                ))}
              </>
            )}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: Spacing.md } });
