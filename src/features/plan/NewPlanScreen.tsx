import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/app/brand-mark';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { TextField } from '@/components/ui/text-field';
import { currentLanguage } from '@/i18n';
import { prefs } from '@/storage';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Radius, Spacing, useTheme } from '@/theme';
import { addDays, dayLabel, isoDate } from '@/utils/dates';
import { useStartPlan } from './useStartPlan';

/** States the server has official rules for (copilot/regulations adapters). */
export const STATES = [
  { name: 'Washington', agency: 'WDFW' },
  { name: 'Oregon', agency: 'ODFW' },
  { name: 'California', agency: 'CDFW' },
  { name: 'Texas', agency: 'TPWD' },
  { name: 'Florida', agency: 'FWC' },
];
const STATE_KEY = 'trip-state';
const EXAMPLES = [
  { state: 'Washington', label: 'Green River · Coho', text: 'I want to fish for coho at the Green River near Auburn tomorrow' },
  { state: 'Washington', label: 'Lake Washington · Trout', text: 'Trout fishing at Lake Washington this weekend from shore' },
  { state: 'Washington', label: 'Westport · Surfperch', text: 'Surfperch at Westport tomorrow' },
];

export function NewPlanScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const startPlan = useStartPlan();
  const enabled = useResearchPrefs((s) => s.enabled);
  const [state, setState] = useState(() => prefs.get(STATE_KEY) ?? '');
  const [location, setLocation] = useState('');
  const [species, setSpecies] = useState('');
  // The coming week only: hourly forecasts are reliable this far. Tomorrow by default.
  const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(new Date(), i)));
  const [date, setDate] = useState(days[1]);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);

  const pickState = (name: string) => {
    setState(name);
    prefs.set(STATE_KEY, name);
    setMissing(null);
  };

  const run = async (text: string, extra: Parameters<typeof startPlan>[1]) => {
    if (!state) {
      setMissing('state');
      Alert.alert(t('newPlan.needState'));
      return false;
    }
    setBusy(true);
    try {
      return await startPlan(text, { state, ...extra });
    } finally {
      setBusy(false);
    }
  };

  const research = () => {
    if (!location.trim() || !species.trim()) {
      setMissing(!location.trim() ? 'location' : 'species');
      return;
    }
    const label = dayLabel(date);
    const text =
      currentLanguage() === 'zh'
        ? `我想在 ${label}（${date}）去 ${state} 的 ${location.trim()} 钓 ${species.trim()}。`
        : `I want to fish for ${species.trim()} at ${location.trim()}, ${state} on ${label} (${date}).`;
    // The form empties only once the plan started: with no state picked or a failed request, what was typed stays.
    void run(text, { location: location.trim(), species: species.trim(), date, forcePlan: true }).then((started) => {
      if (!started) return;
      setLocation('');
      setSpecies('');
    });
  };

  return (
    <Screen header={<NavHeader title={t('newPlan.planTrip')} />}>
      <View style={styles.welcome}>
        <BrandMark size={44} />
        <AppText variant="h1">{t('newPlan.title')}</AppText>
        <AppText tone="secondary" style={styles.center}>
          {t('newPlan.lead')}
        </AppText>
      </View>

      <Card>
        <AppText variant="kicker" tone="accent">
          {t('newPlan.planTrip')}
        </AppText>
        <AppText variant="caption" tone={missing === 'state' ? 'bad' : 'secondary'}>
          {t('newPlan.state')}
        </AppText>
        <View style={styles.wrap}>
          {STATES.map((s) => (
            <Chip key={s.name} label={`${s.name} · ${s.agency}`} selected={state === s.name} onPress={() => pickState(s.name)} />
          ))}
        </View>
        <TextField
          label={t('newPlan.where')}
          placeholder={t('newPlan.wherePh')}
          value={location}
          onChangeText={setLocation}
          error={missing === 'location' ? t('newPlan.required') : undefined}
        />
        <TextField
          label={t('newPlan.fish')}
          placeholder={t('newPlan.fishPh')}
          value={species}
          onChangeText={setSpecies}
          error={missing === 'species' ? t('newPlan.required') : undefined}
        />
        <AppText variant="caption" tone="secondary">
          {t('newPlan.when')}
        </AppText>
        <View style={styles.wrap}>
          {days.map((d, i) => (
            <Chip
              key={d}
              label={i === 0 ? t('common.today') : dayLabel(d, { weekday: 'short', month: 'numeric', day: 'numeric' })}
              selected={date === d}
              onPress={() => setDate(d)}
            />
          ))}
        </View>
        <Pressable
          onPress={() => router.push('/sources')}
          accessibilityRole="button"
          style={[styles.sources, { backgroundColor: colors.background }]}
        >
          <AppText variant="body">{t('sources.title')}</AppText>
          <AppText variant="small" tone="secondary" style={styles.flex}>
            {t('sources.summary', { count: enabled.length })}
          </AppText>
          <ChevronRight size={18} color={colors.text} strokeWidth={3} />
        </Pressable>
        <Button label={t('newPlan.research')} onPress={research} loading={busy} />
      </Card>

      <View style={styles.wrap}>
        {EXAMPLES.map((e) => (
          <Chip
            key={e.label}
            label={`${e.label} ↗`}
            onPress={() => {
              pickState(e.state);
              void startPlan(e.text, { state: e.state });
            }}
          />
        ))}
      </View>

      <AppText variant="tiny" tone="secondary" style={styles.center}>
        {t('chat.disclaimer')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.md },
  center: { textAlign: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  sources: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radius.lg, paddingHorizontal: Spacing.md - 2, minHeight: 52 },
  flex: { flex: 1, textAlign: 'right' },
});
