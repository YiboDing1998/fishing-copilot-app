import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import type { Candidate, JobState, Regulation } from '@/services/api/plan-types';
import { Bullets, Heading, IntelCard, KeyValue, LinkText, Muted, Quote, StatusBadge } from './bits';
import { FeasibilityCard, PlaceNote } from './FeasibilityCard';
import { NoPlanCard } from './NoPlanCard';
import { WaterNoteCard } from './WaterNoteCard';

/** A rule summary in the reader's language when the server wrote one (official quotes stay as published). */
export function plainRule(reg: Regulation, key: 'species_rule_summary' | 'gear_rules' | 'retention_rules' | 'license_requirements') {
  return (currentLanguage() === 'zh' && reg.in_language?.[key]) || reg[key];
}

const byRank = (a: Candidate, b: Candidate) => (a.rank ?? 99) - (b.rank ?? 99);

/**
 * The Overview tab, as the web app's dashboard.js overview(): the recommended spot (or species-absent, or the no-plan
 * card), whether this way of fishing can be done there, the alternatives, the research path and what could not be
 * verified.
 */
export function OverviewTab({ state, onSend }: { state: JobState; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const rec = state.recommendation ?? {};
  const candidates = state.candidates ?? [];
  const primary = candidates.find((c) => c.id === rec.primary_id);
  const alternatives = candidates.filter((c) => c.id !== rec.primary_id).sort(byRank);
  // owner 12/11: is this way of fishing possible (the primary, or the spot where it was found not possible)
  const checked = primary ?? candidates.find((c) => c.status === 'infeasible');
  const unconfirmed = primary?.feasibility?.verdict === 'unverified';
  const title =
    rec.kind !== 'scouting'
      ? t('plan.primarySpot')
      : unconfirmed
        ? t('plan.scoutingWay')
        : state.run_phase?.no_fresh_catches
          ? t('plan.scoutingLate')
          : t('plan.scoutingSpot');

  const main =
    rec.kind === 'species_absent' ? (
      <IntelCard tone="primary" title={t('plan.absentTitle')}>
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
      <IntelCard tone="primary" title={title} right={<StatusBadge status={primary.status} />}>
        <AppText style={styles.spotName}>{primary.name}</AppText>
        {primary.description ? <Muted>{primary.description}</Muted> : null}
        {primary.coordinates && primary.place_precision === 'water' ? (
          <>
            <AppText style={styles.warn}>{t('plan.waterOnly')}</AppText>
            <LinkText url={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(primary.name)}`} label={t('plan.findWater')} />
          </>
        ) : primary.coordinates ? (
          <View style={styles.maps}>
            <LinkText
              url={`https://www.google.com/maps/search/?api=1&query=${primary.coordinates.latitude},${primary.coordinates.longitude}`}
              label={t('plan.openMaps')}
            />
            <Muted>
              {`${primary.coordinates.latitude.toFixed(4)}, ${primary.coordinates.longitude.toFixed(4)}${primary.coordinates.source ? ` · ${primary.coordinates.source}` : ''}`}
            </Muted>
          </View>
        ) : null}
        <PlaceNote primary={primary} trip={state.trip} />
        <View style={styles.window}>
          <AppText tone="secondary" style={styles.k}>
            {t('plan.bestWindow')}
          </AppText>
          <AppText style={styles.windowTime}>{rec.window ? `${rec.window.start} – ${rec.window.end}` : t('plan.noWindow')}</AppText>
          <Muted>{rec.window ? rec.window.reason : t('plan.noWindowWhy')}</Muted>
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
      </IntelCard>
    ) : state.recommendation ? (
      <NoPlanCard state={state} onSend={onSend} />
    ) : null;

  return (
    <View style={styles.stack}>
      {main}
      {primary ? <WaterNoteCard spot={primary} trip={state.trip} /> : null}
      {checked ? <FeasibilityCard candidate={checked} trip={state.trip} /> : null}
      {primary && alternatives.length ? (
        <IntelCard title={t('plan.alternatives')}>
          {alternatives.map((c, i) => (
            <View key={c.id} style={[styles.alt, i < alternatives.length - 1 && styles.line]}>
              <View style={styles.altHead}>
                <AppText style={styles.altName}>{`#${c.rank ?? '–'} ${c.name}`}</AppText>
                <StatusBadge status={c.status} />
              </View>
              {rec.alternative_notes?.[c.id] || c.status_reason ? <Muted>{rec.alternative_notes?.[c.id] || c.status_reason}</Muted> : null}
            </View>
          ))}
        </IntelCard>
      ) : null}
      {candidates.length ? (
        <IntelCard title={t('plan.researchPath')}>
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
        </IntelCard>
      ) : null}
      {state.gaps?.length ? (
        <IntelCard tone="gaps" title={t('plan.gaps')}>
          <Bullets items={state.gaps} />
        </IntelCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 15 },
  p: { fontSize: 15, lineHeight: 23 },
  spotName: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  warn: { color: '#F3D89A', fontSize: 13 },
  maps: { gap: 4, marginTop: 4 },
  window: {
    gap: 3,
    marginVertical: 6,
    paddingVertical: 13,
    paddingHorizontal: 15,
    borderRadius: 11,
    backgroundColor: '#1D3A2C',
    borderWidth: 1,
    borderColor: '#3F6A49',
  },
  k: { fontSize: 12 },
  windowTime: { fontSize: 24, fontWeight: '700', color: '#B5EA79' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#314B43', backgroundColor: '#1A2B29', borderRadius: 30, paddingVertical: 7, paddingHorizontal: 12 },
  chipText: { fontSize: 12, color: '#D2E5DB' },
  alt: { paddingVertical: 10, gap: 6 },
  line: { borderBottomWidth: 1, borderBottomColor: '#22362F' },
  altHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  altName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  path: { paddingVertical: 8, gap: 8 },
  pathName: { fontSize: 13, fontWeight: '600' },
  chain: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
});
