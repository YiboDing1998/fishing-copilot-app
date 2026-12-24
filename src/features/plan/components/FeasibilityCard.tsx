import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import type { Candidate, Requirement, Trip } from '@/services/api/plan-types';
import { DASH, FcBadge, IntelCard, LinkText, Muted } from './bits';
import { Skin, round } from '@/theme';

/* The way of fishing (owner 12/11), as the web app's feasibility_view.js: what the place is for this way of fishing
   (a spot, an access onto the ice, a launch, a charter operator with its contacts) and the feasibility check
   (pipeline/feasibility.py): each requirement with met / not met / not confirmed and what it stands on. */

const L = (en: string, zh: string) => (currentLanguage() === 'zh' ? zh : en);
const MARK = {
  met: { mark: '✓', en: 'Met', zh: '满足', bg: Skin.soft, color: Skin.ink, state: Skin.ink, bar: Skin.ink },
  not_met: { mark: '✗', en: 'Not met', zh: '不满足', bg: Skin.noSoft, color: Skin.noText, state: Skin.noText, bar: Skin.no },
  unverified: { mark: '?', en: 'Not confirmed', zh: '无法确认', bg: Skin.unsureSoft, color: Skin.unsureText, state: Skin.unsureText, bar: Skin.unsure },
} as const;
const HEAD = {
  feasible: { en: 'Can be done', zh: '可行', tone: 'ok' },
  unverified: { en: 'Not confirmed', zh: '无法确认可行', tone: 'warn' },
  infeasible: { en: 'Not possible on this date', zh: '这一天不可行', tone: 'bad' },
} as const;
/** What to check before going comes first, the confirmed last. */
const FIRST = ['not_met', 'unverified', 'met'];
const WAY: Record<string, [string, string]> = {
  bank: ['bank fishing', '岸钓'],
  wade: ['wading', '涉水钓'],
  ice: ['ice fishing', '冰钓'],
  boat: ['boat fishing', '船钓'],
  kayak: ['kayak fishing', '皮划艇钓'],
  charter: ['a charter trip', '包船钓'],
  any: ['this trip', '这次出钓'],
};
const BY_METHOD: Record<string, string> = { boat: 'launch', kayak: 'launch', charter: 'charter', ice: 'access_point' };

/** What the place is, by way of fishing; for a charter, the operator's own website, phone and harbor. */
export function PlaceNote({ primary, trip }: { primary: Candidate; trip?: Trip }) {
  const kind = primary.place_kind || BY_METHOD[trip?.method ?? ''] || '';
  const note = {
    access_point: L(
      'This is where you get onto the lake. It says nothing about the ice: check the ice itself before stepping on.',
      '这是上湖的入口，不代表冰面安全：上冰前要单独确认冰况。',
    ),
    launch: L(
      'This is where you launch. The fishing ground named here is a general area: find fish there with depth and your sonar.',
      '这是下水 / 出发的地方。名字里的钓场只是大致区域，到了用水深和鱼探找鱼。',
    ),
    charter: L('A charter or guide service: book with them; the crew chooses where to fish.', '包船或向导服务：直接联系预订，船长决定去哪里钓。'),
  }[kind];
  const c = primary.contact ?? {};
  return (
    <>
      {note ? <Muted>{note}</Muted> : null}
      {c.website || c.phone || c.departs_from ? (
        <View style={styles.contact}>
          {c.website ? <LinkText url={/^https?:/.test(c.website) ? c.website : `https://${c.website}`} label={L('Website', '官网')} /> : null}
          {c.phone ? (
            <AppText style={styles.phone} onPress={() => void Linking.openURL(`tel:${(c.phone ?? '').replace(/[^\d+]/g, '')}`)}>
              {c.phone}
            </AppText>
          ) : null}
          {c.departs_from ? <Muted>{L('Leaves from ', '出发地：') + c.departs_from}</Muted> : null}
        </View>
      ) : null}
    </>
  );
}

/** The feasibility card: the verdict for this way of fishing, and every requirement with its evidence. */
export function FeasibilityCard({ candidate, trip }: { candidate: Candidate; trip?: Trip }) {
  const f = candidate.feasibility;
  if (!f || !f.requirements?.length || f.verdict === 'unchecked') return null;
  const head = HEAD[f.verdict] ?? HEAD.unverified;
  const met = f.requirements.filter((r) => r.verdict === 'met').length;
  const way = WAY[trip?.method ?? ''] ?? WAY.any;
  return (
    <IntelCard title={L('Check before you go', '出发前确认')} right={<FcBadge label={L(head.en, head.zh)} tone={head.tone} />}>
      <AppText tone="secondary" style={styles.ask}>
        {L(`Can you do ${way[0]} here?`, `这里能${way[1]}吗？`)}
      </AppText>
      <View style={styles.meter}>
        {f.requirements.map((r, i) => (
          <View key={i} style={[styles.bar, { backgroundColor: (MARK[r.verdict] ?? MARK.unverified).bar }]} />
        ))}
        <AppText style={styles.count}>{L(`${met} of ${f.requirements.length} confirmed`, `${f.requirements.length} 项中 ${met} 项已确认`)}</AppText>
      </View>
      <View>
        {[...f.requirements]
          .sort((a, b) => FIRST.indexOf(a.verdict) - FIRST.indexOf(b.verdict))
          .map((r, i) => (
            <Need key={i} r={r} />
          ))}
      </View>
      {f.verdict !== 'feasible' ? (
        <Muted>
          {f.verdict === 'infeasible'
            ? L('The plan does not switch your way of fishing for you; the options below are yours to choose.', '方案不会替你换钓法，下面的选项由你决定。')
            : L('What could not be confirmed is listed above: check it before you go.', '上面列出了无法确认的条件，出发前请先确认。')}
        </Muted>
      ) : null}
    </IntelCard>
  );
}

/** One requirement on a line with its mark; why, and the quote it stands on, open on tap. */
function Need({ r }: { r: Requirement }) {
  const [open, setOpen] = useState(false);
  const v = MARK[r.verdict] ?? MARK.unverified;
  return (
    <View style={styles.req}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.reqHead}>
        <View style={[styles.mark, { backgroundColor: v.bg }]}>
          <AppText style={[styles.markText, { color: v.color }]}>{v.mark}</AppText>
        </View>
        <View style={styles.words}>
          <AppText style={styles.need}>{r.need}</AppText>
          <AppText style={[styles.state, { color: v.state }]}>{`${L(v.en, v.zh)}${r.critical ? '' : L(' · nice to have', ' · 非必需')}`}</AppText>
        </View>
        <AppText tone="secondary" style={open && styles.turned}>
          ›
        </AppText>
      </Pressable>
      {open ? (
        <View style={styles.reqBody}>
          {r.reason ? <Muted style={styles.small}>{r.reason}</Muted> : null}
          {r.quote && r.verdict !== 'unverified' ? <AppText style={styles.quote}>{r.quote + (r.evidence_date ? ` (${r.evidence_date})` : '')}</AppText> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contact: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 8, marginVertical: 6 },
  phone: { color: Skin.ink, fontSize: 13 },
  ask: { fontSize: 12.5, lineHeight: 19 },
  meter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
  count: { marginLeft: 6, fontSize: 11.5, lineHeight: 17, color: Skin.ink },
  req: { borderTopWidth: 1, borderTopColor: DASH.line },
  reqHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 12 },
  reqBody: { marginLeft: 34, marginBottom: 12, gap: 6 },
  turned: { transform: [{ rotate: '90deg' }] },
  state: { fontSize: 11.5, lineHeight: 17 },
  mark: { width: 22, height: 22, borderRadius: round(11), alignItems: 'center', justifyContent: 'center' },
  markText: { fontWeight: '700', fontSize: 13 },
  words: { flex: 1, minWidth: 0, gap: 3 },
  need: { fontSize: 14, lineHeight: 21, fontWeight: '700' },
  small: { fontSize: 12.5, lineHeight: 19 },
  quote: { fontSize: 12, lineHeight: 18, color: Skin.ink, borderLeftWidth: 2, borderLeftColor: Skin.line, paddingLeft: 8 },
});
