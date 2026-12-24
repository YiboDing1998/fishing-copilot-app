import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { JobState } from '@/services/api/plan-types';
import { useAuthStore } from '@/stores/authStore';
import { FcBadge, IntelCard, KeyValue, LinkText, Muted, Quote } from './bits';

/* The Reports tab, as the web app's reports.js: what anglers are saying (every community post read), the community
   sources searched, then the dated catch reports with a filter by age. Labels are the web app's, in its dictionary. */

const CATEGORY: Record<string, string> = { recent: 'Recent (≤14 days)', this_season: 'This season', historical: 'Historical', undated: 'Undated' };
const PLATFORM: Record<string, string> = { reddit: 'Reddit', youtube: 'YouTube', facebook: 'Facebook', x: 'X', web: 'Web' };
const OUTCOME = { success: 'ok', failure: 'bad', mixed: 'warn' } as const;
const outcomeTone = (o?: string) => (o && o in OUTCOME ? OUTCOME[o as keyof typeof OUTCOME] : 'muted');

function Platform({ name }: { name?: string }) {
  return (
    <View style={styles.platform}>
      <AppText style={styles.platformText}>{(PLATFORM[name ?? ''] ?? name ?? 'Web').toUpperCase()}</AppText>
    </View>
  );
}

export function ReportsTab({ state }: { state: JobState }) {
  const admin = useAuthStore((st) => st.admin);
  const [filter, setFilter] = useState('all');
  const [more, setMore] = useState(false);
  const all = [...(state.reports ?? [])].sort((a, b) => String(b.posted_date).localeCompare(String(a.posted_date)));
  const d = state.social_digest;
  const posts = d?.posts ?? [];
  const relevant = posts.filter((p) => p.relevant);
  const other = posts.filter((p) => !p.relevant);
  const social = state.social ?? {};
  const names = Object.fromEntries((state.candidates ?? []).map((c) => [c.id, c.name]));
  const filters: [string, string][] = [
    ['all', 'All'],
    ['recent', CATEGORY.recent],
    ['this_season', CATEGORY.this_season],
    ['historical', CATEGORY.historical],
  ];
  return (
    <View style={styles.stack}>
      {posts.length ? (
        <IntelCard title={tr('What anglers are saying')}>
          {d?.overall ? <AppText style={styles.overall}>{d.overall}</AppText> : null}
          <Muted>
            {tr(`${relevant.length} relevant of ${posts.length} posts read`) +
              (d?.skimmed ? tr(` · ${d.skimmed} more search results skimmed (off-topic)`) : '')}
          </Muted>
          {relevant.map((p, i) => (
            <View key={i} style={styles.post}>
              <View style={styles.tags}>
                <Platform name={p.platform} />
                <Muted>{p.posted_date || tr('date unknown')}</Muted>
                {p.outcome && !['unclear', 'not_a_report'].includes(p.outcome) ? <FcBadge label={tr(p.outcome)} tone={outcomeTone(p.outcome)} /> : null}
                {p.comments_read ? <FcBadge label={tr('comments read')} /> : null}
              </View>
              <AppText style={styles.postText}>{p.summary || p.title}</AppText>
              {p.location || p.technique ? (
                <Muted>{[p.location && `${tr('Spot:')} ${p.location}`, p.technique && `${tr('Method:')} ${p.technique}`].filter(Boolean).join(' · ')}</Muted>
              ) : null}
              <Quote text={p.quote} url={p.url} />
              {p.url ? <LinkText url={p.url} label={tr('Open the post ↗')} /> : null}
            </View>
          ))}
          {other.length ? (
            <>
              <Pressable onPress={() => setMore(!more)} accessibilityRole="button" accessibilityState={{ expanded: more }}>
                <AppText style={styles.more}>{`${more ? '▼' : '▶'} ${tr(`${other.length} other posts read (not about this trip)`)}`}</AppText>
              </Pressable>
              {more
                ? other.map((p, i) => (
                    <View key={i} style={styles.otherRow}>
                      <Muted>{`${PLATFORM[p.platform ?? ''] ?? p.platform} · `}</Muted>
                      <LinkText url={p.url ?? ''} label={p.title || p.url} />
                    </View>
                  ))
                : null}
            </>
          ) : null}
        </IntelCard>
      ) : null}
      {Object.keys(social).length ? (
        <IntelCard title={tr('Community sources searched')}>
          {(['reddit', 'youtube', 'facebook', 'x'] as const)
            .filter((n) => social[n])
            .map((n, i, list) => {
              const c = social[n];
              // Owner 12/18: "searched, nothing new" is told apart from "could not be read"; the technical reason is for admins
              const found = !c.posts
                ? 'Searched: no new posts'
                : !c.threads
                  ? `${c.posts} posts found, none about this trip`
                  : `${c.posts} posts found, ${c.threads} read in full`;
              const label =
                { searched: found, ready: 'Available, not searched', skipped: 'Skipped', error: 'Could not be read this time' }[c.status ?? ''] ?? c.status ?? '';
              const tone = c.status === 'error' ? 'warn' : c.status === 'searched' && c.posts ? 'ok' : 'muted';
              return (
                <View key={n} style={[styles.alt, i < list.length - 1 && styles.line]}>
                  <View style={styles.altHead}>
                    <AppText style={styles.altName}>{PLATFORM[n]}</AppText>
                    <FcBadge label={tr(label)} tone={tone} />
                  </View>
                  {c.reason && admin ? <Muted>{c.reason}</Muted> : null}
                  {c.queries?.length ? <Muted>{`${tr('Queries:')} ${c.queries.join(' · ')}`}</Muted> : null}
                </View>
              );
            })}
          {state.monid_spent_usd !== undefined && admin ? <Muted>{tr(`Monid cost this research: $${Number(state.monid_spent_usd).toFixed(5)}`)}</Muted> : null}
        </IntelCard>
      ) : null}
      {!all.length ? (
        <View style={styles.empty}>
          <Muted>{tr('No catch reports with a verified quote were found.')}</Muted>
        </View>
      ) : (
        <>
          <AppText style={styles.section}>{tr('Catch reports')}</AppText>
          <View style={styles.chips}>
            {filters.map(([key, label]) => {
              const count = key === 'all' ? all.length : all.filter((r) => r.category === key).length;
              const on = filter === key;
              return (
                <Pressable key={key} onPress={() => setFilter(key)} style={[styles.chip, on && styles.chipOn]}>
                  <AppText style={[styles.chipText, on && { color: '#B5EA79' }]}>{`${tr(label)} (${count})`}</AppText>
                </Pressable>
              );
            })}
          </View>
          {all
            .filter((r) => filter === 'all' || r.category === filter)
            .map((r, i) => (
              <IntelCard
                key={i}
                title={r.location || r.title || tr('Report')}
                right={
                  <View style={styles.tags}>
                    <Platform name={r.platform} />
                    {r.outcome ? <FcBadge label={tr(r.outcome)} tone={outcomeTone(r.outcome)} /> : null}
                  </View>
                }
              >
                <KeyValue label={tr('Posted')} value={(r.posted_date || tr('unknown')) + (r.date_confirmed ? '' : tr(' (date not confirmed on page)'))} />
                <KeyValue label={tr('Fished')} value={r.trip_date} />
                <KeyValue label={tr('Age')} value={tr(CATEGORY[r.category ?? ''] ?? r.category ?? '')} />
                <KeyValue label={tr('Species')} value={r.species} />
                <KeyValue label={tr('Technique')} value={r.technique} />
                <KeyValue label={tr('Spot')} value={r.candidate_id ? names[r.candidate_id] : undefined} />
                <Quote text={r.quote} url={r.url} />
              </IntelCard>
            ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 15 },
  overall: { fontSize: 15, lineHeight: 24, color: '#D6E3DC' },
  post: { borderWidth: 1, borderColor: '#30433D', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: '#1A2B28', gap: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  platform: { borderWidth: 1, borderColor: '#4D6680', borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 },
  platformText: { fontSize: 10, color: '#B9D4F0', letterSpacing: 0.5 },
  postText: { fontSize: 15, lineHeight: 22 },
  more: { color: '#B5EA79', fontSize: 13, marginTop: 6 },
  otherRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  alt: { paddingVertical: 10, gap: 6 },
  line: { borderBottomWidth: 1, borderBottomColor: '#22362F' },
  altHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  altName: { fontSize: 15, fontWeight: '700' },
  empty: { padding: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: '#29403C', borderRadius: 12 },
  section: { fontSize: 17, fontWeight: '700', marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#314B43', backgroundColor: '#1A2B29', borderRadius: 30, paddingVertical: 7, paddingHorizontal: 12 },
  chipOn: { backgroundColor: '#284238', borderColor: '#4F7A52' },
  chipText: { fontSize: 12, color: '#D2E5DB' },
});
