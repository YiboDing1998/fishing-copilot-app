import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { statusOf } from '../labels';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import type { JobState } from '@/services/api/plan-types';
import { Heading, IntelCard, Muted, Quote, StatusBadge } from './bits';
import { Skin, round } from '@/theme';

/* The Overview card when no spot qualifies (the web app's noplan.js; owner 12/8: read at a glance on a phone):
   a verdict, a season bar, the spots checked (tap one for why), and the next requests as buttons. */

const ICON: Record<string, { mark: string; bg: string; color: string }> = {
  all_closed: { mark: '✗', bg: Skin.no, color: Skin.onNo },
  hazardous: { mark: '!', bg: Skin.no, color: Skin.onNo },
  unresolved: { mark: '?', bg: Skin.unsure, color: Skin.onUnsure },
  no_spots: { mark: '·', bg: Skin.soft, color: Skin.grey },
};
const parse = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};
const dayOfYear = (d: Date) => (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5;

/** Jan..Dec with the open season as green bands and the trip date as a pin. */
function SeasonBar({ ranges, tripDate }: { ranges: { start: string; end: string }[]; tripDate: string }) {
  const trip = parse(tripDate);
  if (!trip || !ranges.length) return null;
  const year = trip.getUTCFullYear();
  const W = 340;
  const x0 = 10;
  const w = W - 20;
  const y = 26;
  const x = (d: Date) => x0 + (dayOfYear(d) / 365) * w;
  const months =
    currentLanguage() === 'zh' ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] : ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const px = x(trip);
  return (
    <Svg width="100%" height={58} viewBox={`0 0 ${W} 58`} style={styles.bar}>
      <Rect x={x0} y={y} width={w} height={10} rx={5} fill={Skin.line} />
      {ranges.map((r, i) => {
        const a = parse(`${year}-${r.start}`);
        const b = parse(`${year}-${r.end}`);
        return a && b ? <Rect key={i} x={x(a)} y={y} width={Math.max(3, x(b) - x(a))} height={10} rx={5} fill={Skin.go} /> : null;
      })}
      {months.map((m, i) => (
        <SvgText key={i} x={x0 + ((i + 0.5) * w) / 12} y={52} fill={Skin.grey} fontSize={9} textAnchor="middle">
          {m}
        </SvgText>
      ))}
      <Line x1={px} x2={px} y1={12} y2={y + 12} stroke={Skin.no} strokeWidth={2} />
      <Circle cx={px} cy={10} r={4} fill={Skin.no} />
    </Svg>
  );
}

export function NoPlanCard({ state, onSend }: { state: JobState; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const rec = state.recommendation ?? {};
  const trip = state.trip ?? {};
  const icon = ICON[rec.case ?? ''] ?? ICON.unresolved;
  const title = ICON[rec.case ?? ''] ? t(`noPlan.${rec.case}`) : t('noPlan.unresolved');
  const candidates = state.candidates ?? [];
  const byId = Object.fromEntries(candidates.map((c) => [c.id, c]));
  const spots = rec.spots?.length
    ? rec.spots.map((s) => byId[s.id] ?? { ...s, name: s.name ?? '' })
    : candidates.filter((c) => ['closed', 'unresolved', 'conditions_risk'].includes(c.status ?? ''));
  const reopenLine = () => {
    const a = parse(trip.date ?? '');
    const b = parse(rec.reopens ?? '');
    if (!a || !b) return null;
    const days = Math.round((b.getTime() - a.getTime()) / 864e5);
    return t('noPlan.reopens', {
      month: b.getUTCMonth() + 1,
      day: b.getUTCDate(),
      date: b.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      days,
    });
  };
  const reopen = reopenLine();
  return (
    <IntelCard>
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: icon.bg }]}>
          <AppText style={[styles.iconText, { color: icon.color }]}>{icon.mark}</AppText>
        </View>
        <AppText style={styles.title}>{title}</AppText>
      </View>
      {rec.summary ? <AppText style={styles.summary}>{rec.summary}</AppText> : null}
      {rec.open_ranges?.length && trip.date ? (
        <>
          <SeasonBar ranges={rec.open_ranges} tripDate={trip.date} />
          <View style={styles.legend}>
            <View style={styles.key}>
              <View style={[styles.swatch, { backgroundColor: Skin.go }]} />
              <AppText tone="secondary" style={styles.legendText}>
                {t('noPlan.openSeason')}
              </AppText>
            </View>
            <View style={styles.key}>
              <View style={[styles.swatch, styles.round, { backgroundColor: Skin.no }]} />
              <AppText tone="secondary" style={styles.legendText}>
                {t('noPlan.yourDate')}
              </AppText>
            </View>
          </View>
          {reopen ? <AppText style={styles.reopen}>{reopen}</AppText> : null}
        </>
      ) : null}
      {spots.length ? <Heading>{t('noPlan.spotsChecked')}</Heading> : null}
      {spots.map((c) => (
        <Spot key={c.id} c={c} />
      ))}
      {rec.options?.length ? (
        <>
          <Heading>{t('plan.whatNext')}</Heading>
          <View style={styles.chips}>
            {rec.options.map((o) => (
              <Pressable key={o.request} onPress={() => onSend(o.request)} accessibilityRole="button" style={styles.chip}>
                <AppText style={styles.chipText}>{o.label}</AppText>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </IntelCard>
  );
}

/** A checked spot: its name and status; tap for why (hazards, the rule's reasoning, the annual rule quote). */
function Spot({ c }: { c: NonNullable<JobState['candidates']>[number] | { id: string; name: string } }) {
  const [open, setOpen] = useState(false);
  const full = c as NonNullable<JobState['candidates']>[number];
  const reg = full.regulation ?? {};
  const why = (full.conditions?.hazards ?? []).join(' ') || (currentLanguage() === 'zh' && reg.in_language?.reasoning) || reg.reasoning || full.status_reason;
  return (
    <View style={styles.spot}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.spotHead}>
        <AppText style={[styles.spotName, open && { color: Skin.ink }]}>{c.name}</AppText>
        <StatusBadge status={statusOf(full)} />
      </Pressable>
      {open ? (
        <>
          {why ? <Muted>{why}</Muted> : null}
          <Quote text={reg.annual_rule_quote} url={reg.reach_url} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: round(17), alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 17 },
  title: { fontSize: 19, fontWeight: '700', flexShrink: 1 },
  summary: { marginTop: 10, marginBottom: 4, fontSize: 15, lineHeight: 22 },
  bar: { marginTop: 12, marginBottom: 2, maxWidth: 460 },
  legend: { flexDirection: 'row', gap: 14 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  round: { borderRadius: 5 },
  legendText: { fontSize: 11 },
  reopen: { marginTop: 8, fontSize: 16, fontWeight: '600', color: Skin.ink },
  spot: { borderTopWidth: 1, borderTopColor: Skin.line, paddingVertical: 9, gap: 6 },
  spotHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  spotName: { fontSize: 14, flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: Skin.line, backgroundColor: Skin.soft, borderRadius: round(30), paddingVertical: 8, paddingHorizontal: 14 },
  chipText: { fontSize: 13, color: Skin.ink },
});
