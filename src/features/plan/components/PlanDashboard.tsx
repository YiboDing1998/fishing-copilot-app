import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from '@/components/ui/chip';
import type { JobState } from '@/services/api/plan-types';
import { Spacing } from '@/theme';
import { ConditionsTab } from './ConditionsTab';
import { OverviewTab } from './OverviewTab';
import { RegulationsTab } from './RegulationsTab';
import { ReportsTab } from './ReportsTab';
import { SetupTab } from './SetupTab';

const TABS = ['overview', 'conditions', 'reports', 'regulations', 'setup'] as const;
type Tab = (typeof TABS)[number];

/** A plan's five tabs: Overview · Conditions · Reports · Regulations · Setup. */
export function PlanDashboard({ state, jobId, onSend }: { state: JobState; jobId: string; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('overview');
  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map((k) => (
          <Chip key={k} label={t(`plan.tab.${k}`)} selected={tab === k} onPress={() => setTab(k)} />
        ))}
      </ScrollView>
      {tab === 'overview' ? <OverviewTab state={state} onSend={onSend} /> : null}
      {tab === 'conditions' ? <ConditionsTab state={state} /> : null}
      {tab === 'reports' ? <ReportsTab state={state} /> : null}
      {tab === 'regulations' ? <RegulationsTab state={state} /> : null}
      {tab === 'setup' ? <SetupTab state={state} jobId={jobId} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  tabs: { gap: Spacing.sm },
});
