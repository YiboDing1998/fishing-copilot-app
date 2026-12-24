import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { JobState } from '@/services/api/plan-types';
import { useAuthStore } from '@/stores/authStore';
import { ConditionsTab } from './ConditionsTab';
import { OverviewTab } from './OverviewTab';
import { RegulationsTab } from './RegulationsTab';
import { ReportsTab } from './ReportsTab';
import { RunSummary } from './RunSummary';
import { SetupTab } from './SetupTab';
import { TabChecked } from './TabChecked';
import { Skin, round } from '@/theme';

const TABS = ['overview', 'conditions', 'reports', 'regulations', 'setup'] as const;
type Tab = (typeof TABS)[number];

/** A plan's five tabs (owner: keep the Dashboard design): Overview · Conditions · Reports · Regulations · Setup. */
export function PlanDashboard({ state, jobId, onSend }: { state: JobState; jobId: string; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('overview');
  const admin = useAuthStore((s) => s.admin);
  const checked = state.tab_status?.[tab];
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
              <AppText style={[styles.tabText, tab === k && styles.onText]}>{t(`plan.tab.${k}`)}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {checked ? <TabChecked status={checked} rig={tab === 'setup'} /> : null}
      {tab === 'overview' ? <OverviewTab state={state} onSend={onSend} /> : null}
      {tab === 'conditions' ? <ConditionsTab state={state} /> : null}
      {tab === 'reports' ? <ReportsTab state={state} /> : null}
      {tab === 'regulations' ? <RegulationsTab state={state} /> : null}
      {tab === 'setup' ? <SetupTab state={state} jobId={jobId} /> : null}
      {admin && state.run_summary ? <RunSummary run={state.run_summary} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  // One segmented control of separate blocks; it scrolls when the labels are wider than the phone.
  bar: { marginTop: 4, marginHorizontal: -12 },
  tabs: { flexGrow: 1, gap: 6, paddingHorizontal: 12 },
  tab: { flexGrow: 1, alignItems: 'center', borderRadius: round(15), paddingVertical: 11, paddingHorizontal: 13, backgroundColor: Skin.card },
  on: { backgroundColor: Skin.main },
  tabText: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: Skin.ink },
  onText: { color: Skin.onMain },
});
