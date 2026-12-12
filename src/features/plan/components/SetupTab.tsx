import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import type { JobState } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme } from '@/theme';
import { Bullets, Heading, LinkText } from './bits';
import { RigExtras } from './RigExtras';

export function SetupTab({ state, jobId }: { state: JobState; jobId: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = state.setup;
  if (!s) return <AppText tone="secondary">{t('setup.none')}</AppText>;
  const parts = s.components ?? [];
  return (
    <View style={styles.stack}>
      <Card title={s.rig_name}>
        {s.summary ? <AppText tone="secondary">{s.summary}</AppText> : null}
        {s.checks?.problems?.length ? (
          <>
            <Heading>{t('setup.doubleCheck')}</Heading>
            <Bullets items={s.checks.problems} tone="warn" />
          </>
        ) : s.checks ? (
          <AppText tone="ok">{t(s.checks.local_sources ? 'setup.checkedLocal' : 'setup.checkedGeneral', { count: s.checks.local_sources ?? 0 })}</AppText>
        ) : null}
        <Heading>{t('setup.components')}</Heading>
        <View>
          {parts.map((c, i) => (
            <View key={i} style={styles.part}>
              <View style={styles.rail}>
                <View style={[styles.node, { borderColor: colors.accent, backgroundColor: c.basis === 'local_source' ? colors.accent : 'transparent' }]}>
                  <AppText variant="tiny" style={{ color: c.basis === 'local_source' ? colors.onAccent : colors.accentText }}>
                    {i + 1}
                  </AppText>
                </View>
                {i < parts.length - 1 ? <View style={[styles.line, { backgroundColor: colors.border }]} /> : null}
              </View>
              <View style={styles.partBody}>
                <AppText variant="body">{c.name}</AppText>
                {c.spec ? (
                  <AppText variant="small" tone="secondary">
                    {c.spec}
                  </AppText>
                ) : null}
                {c.connection ? <AppText variant="small">↳ {c.connection}</AppText> : null}
                {c.basis === 'local_source' && c.source_url ? <LinkText url={c.source_url} label={t('setup.localSource')} /> : null}
              </View>
            </View>
          ))}
        </View>
        <AppText variant="small" tone="secondary">
          {t('setup.legend')}
        </AppText>
      </Card>
      {s.steps?.length ? (
        <Card title={t('setup.howRig')}>
          <Bullets items={s.steps} />
        </Card>
      ) : null}
      {s.techniques?.length || s.bait_options?.length ? (
        <Card title={t('setup.howFish')}>
          <Bullets items={s.techniques} />
          {s.bait_options?.length ? <Heading>{t('setup.baits')}</Heading> : null}
          <Bullets items={s.bait_options} />
        </Card>
      ) : null}
      <Card title={t('setup.gearCheck')}>
        <AppText>{s.gear_rule_check || t('setup.noGearRules')}</AppText>
      </Card>
      <RigExtras jobId={jobId} initial={state.rig ?? {}} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.md },
  part: { flexDirection: 'row', gap: Spacing.sm + 4 },
  rail: { alignItems: 'center', width: 26 },
  node: { width: 24, height: 24, borderRadius: Radius.full, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, minHeight: 14 },
  partBody: { flex: 1, gap: 2, paddingBottom: Spacing.md },
});
