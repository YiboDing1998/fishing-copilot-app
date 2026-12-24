import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { JobState } from '@/services/api/plan-types';
import { useAuthStore } from '@/stores/authStore';
import { Bullets, Heading, IntelCard, KeyValue, LinkText, Muted, Quote, StatusBadge } from './bits';
import { plainRule } from './OverviewTab';

/* The Regulations tab, as the web app's dashboard.js regulations(): every spot checked against the official rules
   for its exact reach on the trip date: the answer first (open, closed, not confirmed), then the rules and their
   official quotes. How it was checked shows to admins only. */

const SEASON: Record<string, { label: string; tone: 'ok' | 'warn' | 'bad' }> = {
  open: { label: 'Open', tone: 'ok' },
  closed: { label: 'Closed', tone: 'bad' },
  catch_and_release: { label: 'Catch and release only', tone: 'warn' },
};
const NOT_CONFIRMED = { label: 'Not confirmed', tone: 'warn' } as const;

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
  const admin = useAuthStore((st) => st.admin);
  return (
    <View style={styles.stack}>
      <Muted>
        {tr('Each spot is checked against the official state rules for the trip date. Always confirm before fishing.')}
      </Muted>
      {ordered.map((c) => {
        const r = c.regulation;
        if (!r)
          return (
            <IntelCard key={c.id} title={`#${c.rank ?? '–'} ${c.name}`} right={<StatusBadge status={c.status} />}>
              <Muted>{c.status_reason || tr('Not checked — an earlier candidate already qualified.')}</Muted>
            </IntelCard>
          );
        // Open, closed and not confirmed are three answers: a rule that could not be confirmed never reads as open.
        const unconfirmed = c.status === 'unresolved' || r.status === 'unresolved';
        const season = (!unconfirmed && SEASON[r.season_on_trip_date ?? '']) || NOT_CONFIRMED;
        const em = r.emergency_review ?? {};
        const kb = r.knowledge_base;
        const tokens = kb ? `${(kb.tokens_in ?? 0).toLocaleString()} in / ${(kb.tokens_out ?? 0).toLocaleString()} out` : '';
        const links = [...new Set([r.reach_url, r.license_url, r.emergency_url, em.url].filter(Boolean) as string[])];
        const matches = em.matches ?? [];
        return (
          <IntelCard key={c.id} title={`#${c.rank ?? '–'} ${c.name}`} right={<StatusBadge status={c.status} />}>
            {unconfirmed ? (
              <AppText tone="warn">
                {tr('The rules for this spot could not be fully confirmed. Check the official rules linked below before fishing here.')}
              </AppText>
            ) : null}
            <View>
              <AppText tone={season.tone} style={styles.season}>
                {tr(season.label)}
              </AppText>
              <Muted>{tr(`On ${trip.date ?? ''}`)}</Muted>
            </View>
            <KeyValue label={tr('Daily limit')} value={r.glance?.daily_limit} />
            <KeyValue label={tr('Minimum size')} value={r.glance?.min_size} />
            <KeyValue
              label={tr('Emergency rules')}
              value={tr(em.state !== 'reviewed' ? 'Could not be read' : matches.length ? `${matches.length} mention this water` : 'None mention this water')}
            />
            {r.emergency_effect && !/^none$/i.test(r.emergency_effect) ? <AppText tone="warn">{r.emergency_effect}</AppText> : null}
            {r.reach_boundaries_quote ? (
              <>
                <Heading>{tr('Reach boundaries')}</Heading>
                <Quote text={r.reach_boundaries_quote} url={r.reach_url} />
              </>
            ) : null}
            {r.annual_rule_quote ? (
              <>
                <Heading>{tr('Annual rule')}</Heading>
                <Quote text={r.annual_rule_quote} url={r.reach_url} />
              </>
            ) : null}
            <KeyValue label={tr('Allowed')} value={plainRule(r, 'species_rule_summary')} />
            <KeyValue label={tr('Gear')} value={plainRule(r, 'gear_rules')} />
            <Quote text={r.gear_quote} />
            <KeyValue label={tr('Retention')} value={plainRule(r, 'retention_rules')} />
            <Quote text={r.retention_quote} />
            <KeyValue label={tr('License')} value={plainRule(r, 'license_requirements')} />
            <Quote text={r.license_quote} url={r.license_url} />
            {matches.length || r.emergency_quote ? <Heading>{tr('Emergency rules')}</Heading> : null}
            {matches.map((m, i) => (
              <View key={i} style={styles.em}>
                {m.url ? <LinkText url={m.url} label={m.title || m.url} /> : <AppText style={styles.emTitle}>{m.title}</AppText>}
                {ruleExcerpt(m) ? <Muted>{ruleExcerpt(m)}</Muted> : null}
              </View>
            ))}
            <Quote text={r.emergency_quote} url={r.emergency_url} />
            {admin ? (
              <>
                {/* Owner 12/18: the checking itself is not for anglers */}
                <Heading>{tr('How this was checked')}</Heading>
                <Bullets items={r.issues} tone="warn" />
                <KeyValue label={tr('Rule entry')} value={r.reach_name} />
                <KeyValue label={tr('Spot inside reach?')} value={r.spot_in_reach ? `${r.spot_in_reach} — ${r.placement_reasoning ?? ''}` : ''} />
                <KeyValue
                  label={tr('Listing')}
                  value={tr(
                    em.state === 'reviewed'
                      ? `Read ${em.pages_read ?? 0} page(s); ${matches.length} entr${matches.length === 1 ? 'y' : 'ies'} mention this water`
                      : `Could not be read (${em.reason || em.state || 'unknown'})`,
                  )}
                />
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
              </>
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
  season: { fontSize: 22, fontWeight: '700' },
  em: { gap: 4, paddingLeft: 6 },
  emTitle: { fontWeight: '700' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
