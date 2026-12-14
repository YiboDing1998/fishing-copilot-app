import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { JobState } from '@/services/api/plan-types';
import { Bullets, Heading, IntelCard, KeyValue, LinkText, Muted, Quote, StatusBadge } from './bits';
import { plainRule } from './OverviewTab';

/* The Regulations tab, as the web app's dashboard.js regulations(): every spot checked against the official rules
   for its exact reach on the trip date, with each quote, the emergency rules read, and where the text came from. */

const VERIFIED = ['legal_open', 'conditions_ok', 'conditions_risk', 'recommended'];
const RULE_PART: Record<string, string> = {
  reach_boundaries: 'reach boundary',
  annual_rule: 'annual rule',
  gear: 'gear rule',
  retention: 'retention rule',
  license: 'license rule',
  emergency: 'emergency rule',
};

/** "annual_rule_quote was not found on …" in plain words (dashboard.js explainIssue). */
function explainIssue(text: string) {
  const m = /^(\w+?)_quote was not found on/.exec(text || '');
  if (!m) return text;
  return (
    `The ${RULE_PART[m[1]] || m[1].replace(/_/g, ' ')} text the checker quoted could not be matched word for word on the official page, ` +
    'so that part is not counted as verified. Open the link below and read it yourself.'
  );
}

/** An emergency rule page's own lines: from "Action:" (WDFW) or after its title, up to the reason / contacts. */
function ruleExcerpt(m: { title?: string; text?: string }) {
  let t = m.text || '';
  const action = t.search(/Action:|Effective dates?:/);
  if (action >= 0) t = t.slice(action);
  else if (m.title && t.lastIndexOf(m.title) >= 0) t = t.slice(t.lastIndexOf(m.title) + m.title.length);
  else return '';
  const end = t.search(/Reason for action|Additional information|Information contact/);
  if (end > 0) t = t.slice(0, end);
  t = t.replace(/\s+/g, ' ').trim();
  return t.length > 420 ? `${t.slice(0, 420)}…` : t;
}

export function RegulationsTab({ state }: { state: JobState }) {
  const ordered = [...(state.candidates ?? [])].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const trip = state.trip ?? {};
  return (
    <View style={styles.stack}>
      <Muted>
        {tr(
          'Each spot is checked against the official state rules for its exact reach on the trip date. A spot is only marked legal when every quoted rule was found on an official page. Always confirm before fishing.',
        )}
      </Muted>
      {ordered.map((c) => {
        const r = c.regulation;
        if (!r)
          return (
            <IntelCard key={c.id} title={`#${c.rank ?? '–'} ${c.name}`} right={<StatusBadge status={c.status} />}>
              <Muted>{c.status_reason || tr('Not checked — an earlier candidate already qualified.')}</Muted>
            </IntelCard>
          );
        const em = r.emergency_review ?? {};
        const kb = r.knowledge_base;
        const tokens = kb ? `${(kb.tokens_in ?? 0).toLocaleString()} in / ${(kb.tokens_out ?? 0).toLocaleString()} out` : '';
        const links = [...new Set([r.reach_url, r.license_url, r.emergency_url, em.url].filter(Boolean) as string[])];
        const matches = em.matches ?? [];
        return (
          <IntelCard key={c.id} title={`#${c.rank ?? '–'} ${c.name}`} right={<StatusBadge status={c.status} />}>
            {r.issues?.length && !VERIFIED.includes(c.status ?? '') ? (
              <View style={styles.why}>
                <AppText style={styles.whyTitle}>{tr(r.status === 'closed' ? 'Why closed' : 'Why legality is unresolved')}</AppText>
                <Bullets items={r.issues.map(explainIssue)} />
                {r.reasoning ? <Muted>{`${tr('What the rules seem to say:')} ${r.reasoning}`}</Muted> : null}
              </View>
            ) : null}
            <KeyValue label={tr('Target / date')} value={`${trip.species ?? ''} · ${trip.date ?? ''}`} />
            <KeyValue label={tr('Rule entry')} value={r.reach_name} />
            {r.reach_boundaries_quote ? (
              <>
                <Heading>{tr('Reach boundaries')}</Heading>
                <Quote text={r.reach_boundaries_quote} url={r.reach_url} />
              </>
            ) : null}
            <KeyValue label={tr('Spot inside reach?')} value={r.spot_in_reach ? `${r.spot_in_reach} — ${r.placement_reasoning ?? ''}` : ''} />
            {r.annual_rule_quote ? (
              <>
                <Heading>{tr('Annual rule')}</Heading>
                <Quote text={r.annual_rule_quote} url={r.reach_url} />
              </>
            ) : null}
            <KeyValue
              label={tr('Season on trip date')}
              value={r.season_on_trip_date === 'catch_and_release' ? tr('Open — catch and release only') : r.season_on_trip_date}
            />
            <KeyValue label={tr('Allowed')} value={plainRule(r, 'species_rule_summary')} />
            <KeyValue label={tr('Gear')} value={plainRule(r, 'gear_rules')} />
            <Quote text={r.gear_quote} />
            <KeyValue label={tr('Retention')} value={plainRule(r, 'retention_rules')} />
            <Quote text={r.retention_quote} />
            <KeyValue label={tr('License')} value={plainRule(r, 'license_requirements')} />
            <Quote text={r.license_quote} url={r.license_url} />
            <Heading>{tr('Emergency rules')}</Heading>
            {em.state === 'reviewed' ? (
              <>
                <KeyValue
                  label={tr('Listing')}
                  value={tr(`Read ${em.pages_read ?? 0} page(s); ${matches.length} entr${matches.length === 1 ? 'y' : 'ies'} mention this water`)}
                />
                {matches.map((m, i) => (
                  <View key={i} style={styles.em}>
                    {m.url ? <LinkText url={m.url} label={m.title || m.url} /> : <AppText style={styles.emTitle}>{m.title}</AppText>}
                    {ruleExcerpt(m) ? <Muted>{ruleExcerpt(m)}</Muted> : null}
                  </View>
                ))}
              </>
            ) : (
              <KeyValue label={tr('Listing')} value={`Could not be read (${em.reason || em.state || 'unknown'})`} />
            )}
            <KeyValue label={tr('Effect')} value={r.emergency_effect} />
            <Quote text={r.emergency_quote} url={r.emergency_url} />
            <KeyValue label={tr('Reasoning')} value={r.reasoning} />
            {kb ? (
              <KeyValue
                label={tr('Rule text from')}
                value={
                  kb.used
                    ? `Knowledge base (synced copy of the official page): ${(kb.entries ?? []).join(', ')} · ${kb.pages_fetched ?? 0} page(s) read on the web · ${tokens} tokens`
                    : `The web (not in the knowledge base) · ${kb.pages_fetched ?? 0} page(s) read · ${tokens} tokens`
                }
              />
            ) : null}
            <View style={styles.links}>
              {links.map((u) => (
                <LinkText key={u} url={u} />
              ))}
            </View>
          </IntelCard>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 15 },
  why: {
    borderWidth: 1,
    borderColor: '#6F6243',
    backgroundColor: '#2A2620',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 10,
    gap: 8,
  },
  whyTitle: { color: '#F3D89A', fontWeight: '700' },
  em: { gap: 4, paddingLeft: 6 },
  emTitle: { fontWeight: '700' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
