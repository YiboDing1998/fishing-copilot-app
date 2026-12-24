import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { JobState } from '@/services/api/plan-types';
import { Spacing } from '@/theme';
import { ConditionsTab } from './ConditionsTab';
import { OverviewTab } from './OverviewTab';
import { RegulationsTab } from './RegulationsTab';
import { ReportsTab } from './ReportsTab';
import { SetupTab } from './SetupTab';
import { TabChecked } from './TabChecked';

const TABS = ['overview', 'conditions', 'reports', 'regulations', 'setup'] as const;
type Tab = (typeof TABS)[number];

/** A plan's five tabs (owner: keep the Dashboard design): Overview · Conditions · Reports · Regulations · Setup. */
export function PlanDashboard({ state, jobId, onSend }: { state: JobState; jobId: string; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('overview');
  const checked = tab === 'overview' ? undefined : state.tab_status?.[tab];
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map((k) => (
            <Pressable
              key={k}
              onPress={() => setTab(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === k }}
              style={[styles.tab, tab === k && styles.on]}
            >
              <AppText style={[styles.tabText, { color: tab === k ? '#B5EA79' : '#97AAA4' }]}>{t(`plan.tab.${k}`)}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {checked ? <TabChecked status={checked} /> : null}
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
  // The web app's .dashboard-tabs: text tabs on a line, the open one on a green tile.
  bar: { borderBottomWidth: 1, borderBottomColor: '#29403C', paddingBottom: 8, marginTop: 6 },
  tabs: { gap: 6 },
  tab: { paddingVertical: 11, paddingHorizontal: 13, borderRadius: 8 },
  on: { backgroundColor: '#284238' },
  tabText: { fontSize: 13 },
});
