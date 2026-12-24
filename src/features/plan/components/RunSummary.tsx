import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLocale } from '@/i18n';
import type { RunSummary as Run } from '@/services/api/plan-types';
import { Skin, round } from '@/theme';

/** What a plan took, for admins only (dashboard.js runSummary): users never see models, tokens or costs. */
export function RunSummary({ run }: { run: Run }) {
  const { t } = useTranslation();
  const n = (v?: number) => (v ?? 0).toLocaleString(currentLocale());
  const steps = (run.stages ?? []).filter((x) => x.seconds != null);
  const models = Object.entries(run.models ?? {});
  const one = new Set(models.map(([, m]) => m)).size === 1;
  const rows: [string, string][] = [
    ['time', run.seconds == null ? '' : t('run.minutes', { m: Math.floor(run.seconds / 60), s: String(run.seconds % 60).padStart(2, '0') })],
    ['tokens', t('run.tokenParts', { total: n(run.tokens), input: n(run.input), cached: n(run.cached), output: n(run.output) })],
    ['calls', n(run.calls)],
    ['searches', run.billed && !run.web_searches ? t('run.inCost') : n(run.web_searches)],
    [run.billed ? 'cost' : 'estimated', `${run.billed ? '' : '≈ '}$${run.cost_usd.toFixed(2)}`],
    ['models', one ? models[0][1] : models.map(([k, m]) => `${t(`run.model.${k}`, { defaultValue: k })} ${m}`).join(' · ')],
    ['stages', steps.map((x) => `${x.stage} ${Math.round(x.seconds ?? 0)}s`).join(' · ')],
  ];
  return (
    <View style={styles.box}>
      {rows
        .filter(([, value]) => value)
        .map(([key, value]) => (
          <AppText key={key} style={styles.item}>
            <AppText style={styles.label}>{t(`run.${key}`)}</AppText> {value}
          </AppText>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 18,
    rowGap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Skin.line,
    borderRadius: round(10),
    backgroundColor: Skin.card,
  },
  item: { fontSize: 13, lineHeight: 20, color: Skin.grey },
  label: { fontSize: 13, lineHeight: 20, fontWeight: '600', color: Skin.ink },
});
