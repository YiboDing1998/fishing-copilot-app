import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import { serverText as tr } from '@/i18n/server-text';
import type { Candidate, JobState, Regulation } from '@/services/api/plan-types';
import { useAuthStore } from '@/stores/authStore';
import { Bullets, Clamp, DASH, Fold, Heading, IntelCard, KeyValue, LinkText, Muted, Note, Quote, StatusBadge } from './bits';
import { statusOf } from '../labels';
import { plainRule } from './OverviewTab';
import { Skin, round } from '@/theme';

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
  return (
    <View style={styles.stack}>
      <Muted>{'Each spot is checked against the official state rules for the trip date. Always confirm before fishing.'}</Muted>
      {ordered.map((c) => (
        <SpotRules key={c.id} c={c} date={state.trip?.date} />
      ))}
    </View>
  );
}

function SpotRules({ c, date }: { c: Candidate; date?: string }) {
  const { t } = useTranslation();
  const admin = useAuthStore((st) => st.admin);
  const r = c.regulation;
  const head = { title: c.name, rank: c.rank ?? '–', right: <StatusBadge status={statusOf(c)} /> };
  if (!r)
    return (
      <IntelCard {...head}>
        <Muted>{c.status_reason || 'Not checked — an earlier candidate already qualified.'}</Muted>
      </IntelCard>
    );
  // Open, closed and not confirmed are three answers: a rule that could not be confirmed never reads as open.
  const unconfirmed = c.status === 'unresolved' || r.status === 'unresolved';
  const season = (!unconfirmed && SEASON[r.season_on_trip_date ?? '']) || NOT_CONFIRMED;
  const em = r.emergency_review ?? {};
  const matches = em.state === 'reviewed' ? (em.matches ?? []) : [];
  const emergency = em.state !== 'reviewed' ? 'Could not be read' : matches.length ? `${matches.length} mention this water` : 'None mention this water';
  const calm = em.state === 'reviewed' && !matches.length;
  const numbers = [
    [r.glance?.daily_limit, 'Daily limit'],
    [r.glance?.min_size, 'Minimum size'],
    [r.glance?.gear, 'Gear'],
  ].filter(([v]) => v) as [string, string][];
  const rules: [string, string | undefined][] = [
    ['Retention', plainRule(r, 'retention_rules')],
    ['Gear', plainRule(r, 'gear_rules')],
    ['License', plainRule(r, 'license_requirements')],
  ];
  const official = (
    [
      ['Reach boundaries', r.reach_boundaries_quote, r.reach_url],
      ['Annual rule', r.annual_rule_quote, r.reach_url],
      ['Gear', r.gear_quote],
      ['Retention', r.retention_quote],
      ['License', r.license_quote, r.license_url],
      ['Emergency rules', r.emergency_quote, r.emergency_url],
    ] as [string, string?, string?][]
  ).filter(([, text]) => text);
  const links = [...new Set([r.reach_url, r.license_url, r.emergency_url, em.url].filter(Boolean) as string[])];
  return (
    <IntelCard {...head}>
      {unconfirmed ? (
        <Note tone="warn">The rules for this spot could not be fully confirmed. Check the official rules linked below before fishing here.</Note>
      ) : null}
      {r.shellfish ? <Shellfish s={r.shellfish} /> : null}
      {/* The answer first (owner 12/15): open or not on the date, big, with the limits in a few words under it */}
      <View style={[styles.law, { backgroundColor: LAW[season.tone].box }]}>
        <View style={styles.lawHead}>
          <View style={[styles.ring, { borderColor: LAW[season.tone].color }]}>
            <AppText style={[styles.ringMark, { color: LAW[season.tone].color }]}>{{ ok: '✓', bad: '✗', warn: '?' }[season.tone]}</AppText>
          </View>
          <View style={styles.flex}>
            <AppText style={[styles.season, { color: LAW[season.tone].color }]}>{r.place_closed ? t('status.placeClosed') : tr(season.label)}</AppText>
            <AppText style={[styles.on, { color: LAW[season.tone].color }]}>{tr(`On ${date ?? ''}`)}</AppText>
          </View>
        </View>
        {numbers.length ? (
          <View style={styles.numbers}>
            {numbers.map(([value, label]) => (
              <View key={label} style={styles.number}>
                <AppText style={styles.numberValue}>{value}</AppText>
                <AppText style={styles.numberLabel}>{tr(label)}</AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <Clamp text={plainRule(r, 'species_rule_summary')} lines={r.place_closed ? 8 : 2} style={styles.lead} />
      <View>
        <RuleRow mark={calm ? '✓' : '!'} tone={calm ? 'ok' : 'warn'} title="Emergency rules" text={tr(emergency)} />
        {rules.map(([title, text]) => (text ? <RuleRow key={title} mark="·" tone="muted" title={title} text={text} /> : null))}
      </View>
      {r.emergency_effect && !/^none$/i.test(r.emergency_effect) ? <Note tone="warn">{r.emergency_effect}</Note> : null}
      {/* Behind the answers: the official words, the emergency rules found, and for admins how the checker decided */}
      {official.length ? (
        <Fold title={tr('Official rule text')}>
          {official.map(([label, text, url]) => (
            <View key={label}>
              <Heading>{tr(label)}</Heading>
              <Quote text={text} url={url} />
            </View>
          ))}
        </Fold>
      ) : null}
      {matches.length ? (
        <Fold title={tr(`Emergency rules (${matches.length})`)}>
          {matches.map((m, i) => (
            <View key={i} style={styles.em}>
              {m.url ? <LinkText url={m.url} label={m.title || m.url} /> : <AppText style={styles.emTitle}>{m.title}</AppText>}
              <Clamp text={ruleExcerpt(m)} style={styles.emText} />
            </View>
          ))}
        </Fold>
      ) : null}
      {admin ? (
        <Fold title={tr('How this was checked')}>
          <HowChecked r={r} />
        </Fold>
      ) : null}
      {links.length ? (
        <Fold title={tr('Official pages')}>
          {links.map((u) => (
            <LinkText key={u} url={u} />
          ))}
        </Fold>
      ) : null}
    </IntelCard>
  );
}

/** A rule in words: its mark, its name, two lines and More for the rest (.fc-rule-row). */
function RuleRow({ mark, tone, title, text }: { mark: string; tone: keyof typeof DOT; title: string; text: string }) {
  return (
    <View style={styles.rule}>
      <View style={[styles.dot, { backgroundColor: DOT[tone].bg }]}>
        <AppText style={[styles.dotText, { color: DOT[tone].color }]}>{mark}</AppText>
      </View>
      <View style={styles.flex}>
        <AppText style={styles.ruleTitle}>{tr(title)}</AppText>
        <Clamp text={text} lines={2} style={styles.ruleText} />
      </View>
    </View>
  );
}

/** Shellfish toxins and pollution: what the agency says, its words, or where to ask. */
function Shellfish({ s }: { s: NonNullable<Regulation['shellfish']> }) {
  return (
    <>
      <Note tone={s.status === 'open' ? 'ok' : 'warn'}>{s.note[currentLanguage()]}</Note>
      {s.quote ? <Quote text={s.quote} url={s.url} /> : s.link ? <LinkText url={s.link} /> : null}
    </>
  );
}

/** How the checker decided, for admins only (owner 12/18: the checking itself is not for anglers). */
function HowChecked({ r }: { r: Regulation }) {
  const em = r.emergency_review ?? {};
  const found = em.matches?.length ?? 0;
  const kb = r.knowledge_base;
  const tokens = kb ? `${(kb.tokens_in ?? 0).toLocaleString()} in / ${(kb.tokens_out ?? 0).toLocaleString()} out` : '';
  return (
    <>
      <Bullets items={r.issues} tone="warn" />
      <KeyValue label={tr('Rule entry')} value={r.reach_name} />
      <KeyValue label={tr('Spot inside reach?')} value={r.spot_in_reach ? `${r.spot_in_reach} — ${r.placement_reasoning ?? ''}` : ''} />
      <KeyValue
        label={tr('Listing')}
        value={tr(
          em.state === 'reviewed'
            ? `Read ${em.pages_read ?? 0} page(s); ${found} entr${found === 1 ? 'y' : 'ies'} mention this water`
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
  );
}

const LAW = {
  ok: { box: Skin.go, color: Skin.onGo },
  warn: { box: Skin.unsure, color: Skin.onUnsure },
  bad: { box: Skin.no, color: Skin.onNo },
} as const;
const DOT = {
  ok: { bg: Skin.soft, color: DASH.lime },
  warn: { bg: Skin.unsureSoft, color: DASH.warn },
  muted: { bg: Skin.soft, color: Skin.ink },
};

const styles = StyleSheet.create({
  stack: { gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  law: { borderRadius: round(20), padding: 16, marginTop: 4 },
  lawHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ring: { width: 50, height: 50, borderRadius: round(25), borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  ringMark: { fontSize: 21, lineHeight: 26, fontWeight: '800' },
  season: { fontSize: 28, lineHeight: 34, fontWeight: Skin.heavy },
  on: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  number: { flexGrow: 1, flexBasis: 90, backgroundColor: Skin.card, borderRadius: round(14), padding: 10 },
  numberValue: { fontSize: 18, lineHeight: 22, fontWeight: '800' },
  numberLabel: { fontSize: 11.5, lineHeight: 18, color: Skin.grey },
  lead: { color: Skin.ink },
  rule: { flexDirection: 'row', gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: DASH.line },
  dot: { width: 22, height: 22, borderRadius: round(11), alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  dotText: { fontSize: 12, lineHeight: 16, fontWeight: '800' },
  ruleTitle: { fontSize: 14, lineHeight: 22, fontWeight: '600' },
  ruleText: { fontSize: 13, lineHeight: 21, color: Skin.grey },
  em: { gap: 4 },
  emTitle: { fontWeight: '700' },
  emText: { fontSize: 13, lineHeight: 20, color: Skin.grey },
});
