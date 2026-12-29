import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { QuotaEstimate } from '@/components/app/quota-estimate';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { dialog } from '@/components/ui/dialog';
import { SheetPage } from '@/components/ui/sheet-page';
import { TextField } from '@/components/ui/text-field';
import { currentLanguage } from '@/i18n';
import { prefs } from '@/storage';
import { Skin, useTheme, withAlpha, round } from '@/theme';
import { addDays, isoDate } from '@/utils/dates';
import { useStartPlan } from './useStartPlan';

/** States the server has official rules for (copilot/regulations adapters). */
export const STATES = [
  { name: 'Washington', code: 'WA', agency: 'WDFW' },
  { name: 'Oregon', code: 'OR', agency: 'ODFW' },
  { name: 'California', code: 'CA', agency: 'CDFW' },
  { name: 'Texas', code: 'TX', agency: 'TPWD' },
  { name: 'Florida', code: 'FL', agency: 'FWC' },
];
const STATE_KEY = 'trip-state';

/** Starter trips per state, as the web app's pages.js STARTERS: water, fish (i18n key), the request. */
const STARTERS: Record<string, [string, string, string][]> = {
  WA: [
    ['Green River', 'coho', 'Coho at the Green River near Auburn, Washington tomorrow'],
    ['Cowlitz River', 'steelhead', 'Steelhead at the Cowlitz River, Washington tomorrow, bank fishing'],
    ['Lake Washington', 'trout', 'Trout at Lake Washington, Washington this weekend from shore'],
  ],
  OR: [
    ['Wilson River', 'steelhead', 'Winter steelhead on the Wilson River, Oregon this weekend, bank fishing'],
    ['Sandy River', 'steelhead', 'Steelhead on the Sandy River, Oregon tomorrow'],
    ['Detroit Lake', 'trout', 'Trout at Detroit Lake, Oregon this weekend from shore'],
  ],
  CA: [
    ['Lake Berryessa', 'bass', 'Bass at Lake Berryessa, California this weekend from shore'],
    ['Sacramento River', 'stripedBass', 'Striped bass on the Sacramento River, California this weekend'],
    ['Lake Shasta', 'trout', 'Trout at Lake Shasta, California this weekend'],
  ],
  TX: [
    ['Lake Fork', 'largemouth', 'Largemouth bass at Lake Fork, Texas this weekend'],
    ['Galveston', 'speckledTrout', 'Speckled trout at Galveston, Texas tomorrow from the jetty'],
    ['Lake Texoma', 'stripedBass', 'Striped bass at Lake Texoma, Texas this weekend'],
  ],
  FL: [
    ['Lake Okeechobee', 'largemouth', 'Largemouth bass at Lake Okeechobee, Florida this weekend'],
    ['Tampa Bay', 'redfish', 'Redfish in Tampa Bay, Florida tomorrow from shore'],
    ['Florida Keys', 'snapper', 'Snapper in the Florida Keys this weekend'],
  ],
};

/**
 * New plan, the sheet over Echo (the web app's #/new): the state, where, the fish and the day, then "Research this
 * trip"; or one of three starter trips for the chosen state.
 */
export function NewPlanScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const startPlan = useStartPlan();
  const [state, setState] = useState(() => prefs.get(STATE_KEY) ?? '');
  const [location, setLocation] = useState('');
  const [species, setSpecies] = useState('');
  const [date, setDate] = useState(() => isoDate(addDays(new Date(), 1)));
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const code = STATES.find((s) => s.name === state)?.code;
  const examples = code ? STARTERS[code].map((x) => [code, x] as const) : (['WA', 'CA', 'FL'] as const).map((c) => [c, STARTERS[c][0]] as const);
  const [place, fish] = code ? STARTERS[code][0] : ['Green River', 'coho'];

  const pickState = (name: string) => {
    setState(name);
    prefs.set(STATE_KEY, name);
    setMissing(null);
  };

  const run = async (text: string, extra: Parameters<typeof startPlan>[1], chosenState = state) => {
    if (!chosenState) {
      setMissing('state');
      dialog(t('newPlan.needState'));
      return;
    }
    setBusy(true);
    try {
      await startPlan(text, { state: chosenState, ...extra });
    } finally {
      setBusy(false);
    }
  };

  const research = () => {
    if (!state) return void run('', {});
    if (!location.trim() || !species.trim()) {
      setMissing(!location.trim() ? 'location' : 'species');
      return;
    }
    const label = dateWords(date, t);
    const text =
      currentLanguage() === 'zh'
        ? `我想在 ${label}（${date}）去 ${t(`states.${state}`)} 的 ${location.trim()} 钓 ${species.trim()}。`
        : `I want to fish for ${species.trim()} at ${location.trim()}, ${state} on ${label} (${date}).`;
    void run(text, { location: location.trim(), species: species.trim(), date, forcePlan: true }).then(() => {
      setLocation('');
      setSpecies('');
    });
  };

  return (
    <SheetPage tall title={t('echo.newPlan')}>
      <View style={styles.form}>
        <AppText style={styles.kicker}>{t('newPlan.planTrip').toUpperCase()}</AppText>
        <View style={styles.states} accessibilityRole="radiogroup">
          <AppText style={styles.stateLabel}>{t('newPlan.state')}</AppText>
          {STATES.map((s) => {
            const on = state === s.name;
            return (
              <Pressable
                key={s.name}
                onPress={() => pickState(s.name)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[
                  styles.stateChip,
                  { borderColor: missing === 'state' ? Skin.no : on ? colors.accent : colors.fieldBorder },
                  { backgroundColor: on ? withAlpha(colors.accent, 0.18) : Skin.card },
                ]}
              >
                <AppText style={styles.stateName}>{t(`states.${s.name}`)}</AppText>
                <AppText style={[styles.agency, { color: on ? colors.text : Skin.grey }]}>{s.agency}</AppText>
              </Pressable>
            );
          })}
        </View>
        <Field
          label={t('newPlan.where')}
          placeholder={t('newPlan.wherePh', { place })}
          value={location}
          onChangeText={setLocation}
          error={missing === 'location' ? t('newPlan.required') : undefined}
          autoComplete="off"
        />
        <View style={styles.grid}>
          <Field
            label={t('newPlan.fish')}
            placeholder={t('newPlan.fishPh', { fish: t(`fishNames.${fish}`), en: t(`fishNames.${fish}`, { lng: 'en' }) })}
            value={species}
            onChangeText={setSpecies}
            error={missing === 'species' ? t('newPlan.required') : undefined}
            autoComplete="off"
          />
          <DatePicker value={date} onChange={setDate} />
        </View>
        <Button label={t('newPlan.research')} onPress={research} loading={busy} style={styles.go} />
        <QuotaEstimate activity="dashboard" />
      </View>
      <View style={styles.examples}>
        {examples.map(([c, [water, f, message]]) => (
          <Pressable
            key={water}
            onPress={() => {
              const name = STATES.find((s) => s.code === c)?.name ?? '';
              pickState(name);
              void run(message, { forcePlan: true }, name);
            }}
            accessibilityRole="button"
            style={[styles.example, { borderColor: Skin.line, backgroundColor: Skin.soft }]}
          >
            <AppText style={styles.exampleText}>{`${water} · ${t(`fishNames.${f}`)} ↗`}</AppText>
          </Pressable>
        ))}
      </View>
    </SheetPage>
  );
}

/** A box of this form (.new-trip label): a quiet label over a darker box than the app's other forms. */
function Field({ label, ...rest }: React.ComponentProps<typeof TextField>) {
  return (
    <View style={styles.dp}>
      <AppText style={styles.label}>{label}</AppText>
      <TextField {...rest} accessibilityLabel={label} style={styles.input} />
    </View>
  );
}

/** "明天" / "Tomorro", or the weekday: how the trip day is named in the request (datepicker.js label()). */
function dateWords(iso: string, t: (k: string) => string) {
  const today = isoDate(new Date());
  if (iso === today) return t('common.today');
  if (iso === isoDate(addDays(new Date(), 1))) return t('common.tomorrow');
  return new Date(`${iso}T12:00:00`).toLocaleDateString(currentLanguage() === 'zh' ? 'zh-CN' : 'en-US', { weekday: 'long' });
}

/** The trip date: a field showing the day; it opens the coming week (datepicker.js: today .. today + 6). */
function DatePicker({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const locale = currentLanguage() === 'zh' ? 'zh-CN' : 'en-US';
  const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i));
  return (
    <View style={styles.dp}>
      <AppText style={styles.label}>{t('newPlan.when')}</AppText>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[styles.dpButton, { backgroundColor: Skin.card, borderColor: open ? colors.accent : colors.fieldBorder }]}
      >
        <AppText style={styles.dpText}>{short(value)}</AppText>
        <ChevronDown size={18} color={colors.textSecondary} />
      </Pressable>
      {open ? (
        <View style={[styles.dpPanel, { backgroundColor: Skin.soft, borderColor: Skin.line }]}>
          {days.map((d, i) => {
            const iso = isoDate(d);
            const on = iso === value;
            const weekend = d.getDay() === 0 || d.getDay() === 6;
            const name = i === 0 ? t('common.today') : i === 1 ? t('common.tomorrow') : d.toLocaleDateString(locale, { weekday: 'long' });
            return (
              <Pressable
                key={iso}
                onPress={() => {
                  onChange(iso);
                  setOpen(false);
                }}
                style={[styles.dpRow, on && { backgroundColor: colors.accent }]}
              >
                <View style={styles.dpName}>
                  <AppText style={[styles.dpRowText, on && { color: colors.onAccent, fontWeight: '700' }]}>{name}</AppText>
                  {weekend ? (
                    <View style={[styles.weekend, { borderColor: on ? Skin.ink : Skin.line }]}>
                      <AppText style={[styles.weekendText, { color: on ? Skin.onMain : Skin.ink }]}>{t('newPlan.weekend')}</AppText>
                    </View>
                  ) : null}
                </View>
                <AppText style={[styles.dpWhen, { color: on ? Skin.onMain : Skin.grey }]}>
                  {d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Above the starter trips drawn after it: the open date menu hangs over them.
  form: { gap: 12, zIndex: 1 },
  kicker: { fontSize: 10, lineHeight: 16, fontWeight: '700', letterSpacing: 1.8, color: Skin.grey },
  states: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  stateLabel: { fontSize: 12, fontWeight: '500', color: Skin.grey, marginRight: 2 },
  stateChip: { flexDirection: 'row', alignItems: 'baseline', gap: 6, borderWidth: 1, borderRadius: round(999), paddingVertical: 7, paddingHorizontal: 14 },
  stateName: { fontSize: 14 },
  agency: { fontSize: 11 },
  grid: { flexDirection: 'row', gap: 12, zIndex: 2 },
  go: { marginTop: 0 },
  examples: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 18 },
  example: { borderWidth: 1, borderRadius: round(30), paddingVertical: 10, paddingHorizontal: 13 },
  exampleText: { fontSize: 12, color: Skin.ink },
  dp: { flex: 1, gap: 7 },
  label: { fontSize: 12, lineHeight: 19, fontWeight: '500', color: Skin.grey },
  input: { height: 44, paddingVertical: 0, backgroundColor: Skin.card },
  dpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: round(9),
    height: 44,
    paddingHorizontal: 12,
  },
  dpText: { fontSize: 14, fontWeight: '500' },
  dpPanel: {
    position: 'absolute',
    top: '100%',
    right: 0,
    width: 250,
    marginTop: 6,
    borderWidth: 1,
    borderRadius: round(12),
    padding: 12,
    gap: 2,
    zIndex: 20,
    elevation: 20,
  },
  dpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: round(8),
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  dpName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dpRowText: { fontSize: 13 },
  weekend: { borderWidth: 1, borderRadius: round(10), paddingHorizontal: 6 },
  weekendText: { fontSize: 10 },
  dpWhen: { fontSize: 12 },
});
