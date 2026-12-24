import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import type { CatchReport, DigestPost, JobState } from '@/services/api/plan-types';
import { useAuthStore } from '@/stores/authStore';
import { agoWords } from '@/utils/dates';
import { openLink } from '../Markdown';
import { Clamp, DASH, FcBadge, Fold, IntelCard, LinkText, MetaItem, Muted, Quote } from './bits';
import { Skin, round } from '@/theme';

/* The Reports tab, as the web app's reports.js: what anglers are saying (every community post read), the dated catch
   reports with a filter by age, then the community sources searched. Labels are the web app's, in its dictionary. */

const CATEGORY: Record<string, string> = { recent: 'Recent (≤14 days)', this_season: 'This season', historical: 'Historical', undated: 'Undated' };
const PLATFORM: Record<string, string> = { reddit: 'Reddit', youtube: 'YouTube', facebook: 'Facebook', x: 'X', web: 'Web' };
const OUTCOME = { success: 'ok', failure: 'bad', mixed: 'warn' } as const;
const outcomeTone = (o?: string) => (o && o in OUTCOME ? OUTCOME[o as keyof typeof OUTCOME] : 'muted');

/** The platform as a coloured edge and name (shell.css .fc-pf-*). */
const EDGE: Record<string, string> = { reddit: '#FF7A3D', youtube: '#FF5B52', facebook: '#5B8DEF', x: Skin.ink, web: Skin.grey };
const edge = (platform?: string) => EDGE[platform ?? 'web'] ?? EDGE.web;

export function ReportsTab({ state }: { state: JobState }) {
  const [filter, setFilter] = useState('all');
  const all = [...(state.reports ?? [])].sort((a, b) => String(b.posted_date).localeCompare(String(a.posted_date)));
  const names = Object.fromEntries((state.candidates ?? []).map((c) => [c.id, c.name]));
  const filters: [string, string][] = [
    ['all', 'All'],
    ['recent', CATEGORY.recent],
    ['this_season', CATEGORY.this_season],
    ['historical', CATEGORY.historical],
  ];
  return (
    <View style={styles.stack}>
      {state.social_digest?.posts?.length ? <Digest digest={state.social_digest} posts={state.social_digest.posts} /> : null}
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
                <Pressable
                  key={key}
                  onPress={() => setFilter(key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <AppText style={[styles.chipText, on && { color: DASH.lime }]}>{tr(`${label} (${count})`)}</AppText>
                </Pressable>
              );
            })}
          </View>
          {all
            .filter((r) => filter === 'all' || r.category === filter)
            .map((r, i) => (
              <Report key={i} r={r} spot={r.candidate_id ? names[r.candidate_id] : undefined} />
            ))}
        </>
      )}
      <Searched state={state} />
    </View>
  );
}

/** What anglers are saying: the overall answer, the posts about this trip, the others closed. */
function Digest({ digest, posts }: { digest: NonNullable<JobState['social_digest']>; posts: DigestPost[] }) {
  const relevant = posts.filter((p) => p.relevant);
  const other = posts.filter((p) => !p.relevant);
  return (
    <IntelCard title={tr('What anglers are saying')}>
      {digest.overall ? (
        <LinearGradient colors={[Skin.pink, Skin.pink]} style={styles.say}>
          <AppText style={styles.sayMark}>“</AppText>
          <View style={styles.flex}>
            <Clamp text={digest.overall} lines={4} style={styles.sayText} />
          </View>
        </LinearGradient>
      ) : null}
      <Muted>
        {`${relevant.length} relevant of ${posts.length} posts read` + (digest.skimmed ? ` · ${digest.skimmed} more search results skimmed (off-topic)` : '')}
      </Muted>
      {relevant.map((p, i) => (
        <View key={i} style={[styles.post, { borderLeftColor: edge(p.platform) }]}>
          <View style={styles.postHead}>
            <AppText style={[styles.platform, { color: edge(p.platform) }]}>{PLATFORM[p.platform ?? ''] ?? p.platform}</AppText>
            <AppText tone="secondary" style={styles.when}>
              {agoWords(p.posted_date) || tr('date unknown')}
            </AppText>
            {p.outcome && !['unclear', 'not_a_report'].includes(p.outcome) ? <FcBadge label={tr(p.outcome)} tone={outcomeTone(p.outcome)} /> : null}
            {p.comments_read ? <FcBadge label={tr('comments read')} /> : null}
          </View>
          {p.url ? (
            <Pressable onPress={() => openLink(p.url ?? '')} accessibilityRole="link" accessibilityLabel={tr('Open the post')} hitSlop={12} style={styles.open}>
              <AppText style={styles.openText}>↗</AppText>
            </Pressable>
          ) : null}
          <Clamp text={p.summary || p.title} />
          {p.location || p.technique ? (
            <View style={styles.meta}>
              {p.location ? <MetaItem>{`📍 ${p.location}`}</MetaItem> : null}
              {p.technique ? <MetaItem>{`🎣 ${p.technique}`}</MetaItem> : null}
            </View>
          ) : null}
          {p.quote ? (
            <Fold kind="quote" title={tr('Quote')}>
              <Quote text={p.quote} url={p.url} />
            </Fold>
          ) : null}
        </View>
      ))}
      {other.length ? <OtherPosts posts={other} /> : null}
    </IntelCard>
  );
}

function OtherPosts({ posts }: { posts: DigestPost[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <AppText style={styles.more}>{`${open ? '▾' : '▸'} ${tr(`${posts.length} other posts read (not about this trip)`)}`}</AppText>
      </Pressable>
      {open
        ? posts.map((p, i) => (
            <View key={i} style={styles.otherRow}>
              <Muted>{`${PLATFORM[p.platform ?? ''] ?? p.platform} · `}</Muted>
              <LinkText url={p.url ?? ''} label={p.title || p.url} />
            </View>
          ))
        : null}
    </>
  );
}

/** A dated catch report: one line of facts, how it was caught, and its quote on tap (owner 12/15). */
function Report({ r, spot }: { r: CatchReport; spot?: string }) {
  const ago = agoWords(r.posted_date);
  return (
    <IntelCard
      title={r.location || r.title || tr('Report')}
      right={r.outcome ? <FcBadge label={tr(r.outcome)} tone={outcomeTone(r.outcome)} /> : null}
      style={[styles.report, { borderLeftColor: edge(r.platform) }]}
    >
      <View style={styles.meta}>
        <MetaItem>{`🗓 ${r.posted_date || tr('date unknown')}${r.date_confirmed ? '' : ' ?'}${ago ? ` · ${ago}` : ''}`}</MetaItem>
        {r.category ? <MetaItem>{tr(CATEGORY[r.category] ?? r.category)}</MetaItem> : null}
        {r.species ? <MetaItem>{r.species}</MetaItem> : null}
        {spot ? <MetaItem>{`📍 ${spot}`}</MetaItem> : null}
      </View>
      {r.trip_date && r.trip_date !== r.posted_date ? <Muted>{`Fished ${r.trip_date}`}</Muted> : null}
      <Clamp text={r.technique} lines={2} style={styles.method} />
      {r.quote ? (
        <Fold kind="quote" title={tr('Quote')}>
          <Quote text={r.quote} url={r.url} />
        </Fold>
      ) : null}
    </IntelCard>
  );
}

/** Which community sources were searched: background, closed until tapped (owner 12/15). */
function Searched({ state }: { state: JobState }) {
  const admin = useAuthStore((st) => st.admin);
  const social = state.social ?? {};
  const list = (['reddit', 'youtube', 'facebook', 'x'] as const).filter((n) => social[n]);
  if (!list.length) return null;
  return (
    <IntelCard>
      <Fold first title={tr('Community sources searched')}>
        {list.map((n, i) => {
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
              {c.queries?.length ? <Muted style={styles.queries}>{c.queries.join(' · ')}</Muted> : null}
            </View>
          );
        })}
        {state.monid_spent_usd !== undefined && admin ? <Muted>{`Monid cost this research: $${Number(state.monid_spent_usd).toFixed(5)}`}</Muted> : null}
      </Fold>
    </IntelCard>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  flex: { flex: 1 },
  say: { flexDirection: 'row', gap: 6, borderRadius: round(18), paddingVertical: 14, paddingHorizontal: 16 },
  sayMark: { fontSize: 36, lineHeight: 40, height: 26, color: DASH.lime, opacity: 0.6, fontFamily: 'Georgia' },
  sayText: { fontSize: 15, lineHeight: 25, color: Skin.ink },
  post: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderColor: DASH.line,
    borderRadius: round(18),
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: Skin.card,
    gap: 6,
  },
  postHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingRight: 26 },
  platform: { fontSize: 11, lineHeight: 17, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  when: { fontSize: 11.5, lineHeight: 17 },
  open: { position: 'absolute', top: 10, right: 12 },
  openText: { fontSize: 16, lineHeight: 20, color: DASH.lime },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  more: { color: DASH.lime, fontSize: 13, lineHeight: 20 },
  otherRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  report: { borderLeftWidth: 3, borderRadius: round(18), backgroundColor: Skin.card },
  method: { fontSize: 13, lineHeight: 21, color: Skin.ink },
  alt: { paddingVertical: 10, gap: 4 },
  line: { borderBottomWidth: 1, borderBottomColor: Skin.line },
  altHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  altName: { fontSize: 15, lineHeight: 22, fontWeight: '700' },
  queries: { fontSize: 11.5, lineHeight: 18 },
  empty: { padding: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: Skin.line, borderRadius: round(12) },
  section: { fontSize: 17, lineHeight: 25, fontWeight: '700', marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: Skin.line, backgroundColor: Skin.soft, borderRadius: round(30), paddingVertical: 7, paddingHorizontal: 12 },
  chipOn: { backgroundColor: Skin.soft, borderColor: Skin.line },
  chipText: { fontSize: 12, lineHeight: 18, color: Skin.ink },
});
