import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import type { Candidate, JobState, Regulation } from '@/services/api/plan-types';
import { Bullets, Clamp, Fold, Heading, IntelCard, KeyValue, Muted, Note, Quote, Rank, ShortList, StatusBadge } from './bits';
import { FeasibilityCard } from './FeasibilityCard';
import { NoPlanCard } from './NoPlanCard';
import { Facts, GlanceTiles, SpotCard, WindowHero } from './SpotCards';
import { WaterNoteCard } from './WaterNoteCard';
import { isEatWarning, statusOf } from '../labels';
import { Skin, round } from '@/theme';

/** A rule summary in the reader's language when the server wrote one (official quotes stay as published). */
export function plainRule(reg: Regulation, key: 'species_rule_summary' | 'gear_rules' | 'retention_rules' | 'license_requirements') {
  return (currentLanguage() === 'zh' && reg.in_language?.[key]) || reg[key];
}

const byRank = (a: Candidate, b: Candidate) => (a.rank ?? 99) - (b.rank ?? 99);

/**
 * The Overview tab, as the web app's dashboard.js overview(): the spot, its best window and short answers (or
 * species-absent, or the no-plan card), whether this way of fishing can be done there, the reminders, why and tips, the
 * alternatives, then what is background, closed until tapped.
 */
export function OverviewTab({ state, onSend }: { state: JobState; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const rec = state.recommendation ?? {};
  const candidates = state.candidates ?? [];
  const absent = rec.kind === 'species_absent';
  const primary = absent ? undefined : candidates.find((c) => c.id === rec.primary_id);
  const alternatives = candidates.filter((c) => c.id !== rec.primary_id).sort(byRank);
  // owner 12/11: is this way of fishing possible (the primary, or the spot where it was found not possible)
  const checked = primary ?? candidates.find((c) => c.status === 'infeasible');
  const reg = primary?.regulation ?? {};
  const rules = [
    { id: 'rules' as const, value: plainRule(reg, 'species_rule_summary') },
    { id: 'gear' as const, value: plainRule(reg, 'gear_rules') },
    { id: 'license' as const, value: plainRule(reg, 'license_requirements') },
  ];

  return (
    <View style={styles.stack}>
      {absent ? (
        <IntelCard>
          <AppText style={styles.absent}>{t('plan.absentTitle')}</AppText>
          {rec.summary ? <AppText style={styles.p}>{rec.summary}</AppText> : null}
          {(rec.why ?? []).map((w, i) => (
            <Muted key={i}>{w}</Muted>
          ))}
          <Quote text={rec.evidence?.quote} url={rec.evidence?.url} />
          <KeyValue label={t('plan.foundInstead')} value={(state.species_presence?.species_here ?? []).join(', ')} />
          <Heading>{t('plan.whatNext')}</Heading>
          <View style={styles.chips}>
            {(rec.options ?? []).map((o) => (
              <Pressable key={o.request} onPress={() => onSend(o.request)} style={styles.chip}>
                <AppText style={styles.chipText}>{o.label}</AppText>
              </Pressable>
            ))}
          </View>
        </IntelCard>
      ) : primary ? (
        <>
          <SpotCard spot={primary} rec={rec} trip={state.trip} late={state.run_phase?.no_fresh_catches} />
          <WindowHero rec={rec} sun={primary.conditions?.weather?.sun} />
          <GlanceTiles state={state} spot={primary} rec={rec} />
        </>
      ) : state.recommendation ? (
        <NoPlanCard state={state} onSend={onSend} />
      ) : null}
      {checked ? <FeasibilityCard candidate={checked} trip={state.trip} /> : null}
      {primary ? (
        <>
          <WaterNoteCard spot={primary} trip={state.trip} />
          {(primary.conditions?.hazards ?? []).map((text, i) => (
            <Note key={`h${i}`} tone="bad">
              {text}
            </Note>
          ))}
          {(primary.conditions?.cautions ?? []).map((text, i) => (
            <Note key={`c${i}`} tone={isEatWarning(text) ? 'bad' : 'warn'}>
              {text}
            </Note>
          ))}
          {rec.why?.length ? (
            <IntelCard title={t('plan.whyHere')}>
              <ShortList items={rec.why} show={3} kind="reasons" />
            </IntelCard>
          ) : null}
          {rec.tips?.length ? (
            <IntelCard title={t('plan.tips')}>
              <ShortList items={rec.tips} show={3} kind="checks" />
            </IntelCard>
          ) : null}
          {rules.some((r) => r.value) ? (
            <IntelCard>
              <Fold first title={t('plan.rulesGlance')}>
                <Facts items={rules} />
              </Fold>
            </IntelCard>
          ) : null}
          {alternatives.length ? (
            <IntelCard title={t('plan.alternatives')}>
              {alternatives.map((c, i) => (
                <View key={c.id} style={[styles.alt, i < alternatives.length - 1 && styles.line]}>
                  <View style={styles.altHead}>
                    <Rank n={c.rank} />
                    <AppText style={styles.altName}>{c.name}</AppText>
                    <StatusBadge status={statusOf(c)} />
                  </View>
                  <Clamp text={rec.alternative_notes?.[c.id] || c.status_reason} lines={2} style={styles.altNote} />
                </View>
              ))}
            </IntelCard>
          ) : null}
        </>
      ) : null}
      {candidates.length || state.gaps?.length ? (
        <IntelCard>
          {candidates.length ? (
            <Fold first title={t('plan.researchPath')}>
              <Muted>{t('plan.researchLead')}</Muted>
              {[...candidates].sort(byRank).map((c) => (
                <View key={c.id} style={[styles.path, styles.line]}>
                  <AppText style={styles.pathName}>{`#${c.rank ?? '–'} ${c.name}`}</AppText>
                  <View style={styles.chain}>
                    {(c.history?.length ? c.history : [c.status ?? '']).map((s, i) => (
                      <React.Fragment key={i}>
                        {i ? <AppText tone="secondary">→</AppText> : null}
                        <StatusBadge status={s} />
                      </React.Fragment>
                    ))}
                  </View>
                </View>
              ))}
            </Fold>
          ) : null}
          {state.gaps?.length ? (
            <Fold first={!candidates.length} kind="warn" title={t('plan.gaps', { n: state.gaps.length })}>
              <Bullets items={state.gaps} />
            </Fold>
          ) : null}
        </IntelCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  absent: { fontSize: 12, lineHeight: 18, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: Skin.ink },
  p: { fontSize: 15, lineHeight: 23 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: Skin.line, backgroundColor: Skin.soft, borderRadius: round(30), paddingVertical: 7, paddingHorizontal: 12 },
  chipText: { fontSize: 12, color: Skin.ink },
  alt: { paddingVertical: 6, gap: 4 },
  line: { borderBottomWidth: 1, borderBottomColor: Skin.line },
  altHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  altName: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  altNote: { fontSize: 12.5, lineHeight: 20, color: Skin.grey },
  path: { paddingVertical: 8, gap: 8 },
  pathName: { fontSize: 13, fontWeight: '600' },
  chain: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
});
