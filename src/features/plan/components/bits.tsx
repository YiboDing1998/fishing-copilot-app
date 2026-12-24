import React, { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { serverText as tr } from '@/i18n/server-text';
import { useTheme } from '@/theme';
import { STATUS } from '../labels';
import { openLink } from '../Markdown';

/* The Dashboard's building blocks, as the web app's dash_ui.js and dash.css: the answer first, long texts cut to a few
   lines, the rest one tap away. */

/** The Dashboard's own colors (dash.css .trip-dashboard); the rest of the palette is the theme's. */
export const DASH = { card: '#111E1E', line: '#23372F', heroA: '#173A2E', heroB: '#0F2421', lime: '#B5EA79', warn: '#F3C86B', bad: '#FF8C80' };

/** A Dashboard card (.intel-card): a title row with an optional rank before it and a badge after it, then its content. */
export function IntelCard({
  title,
  rank,
  right,
  children,
  style,
}: {
  title?: string;
  rank?: number | string;
  right?: React.ReactNode;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, style]}>
      {title || right ? (
        <View style={styles.head}>
          {rank !== undefined ? <Rank n={rank} /> : null}
          {title ? <AppText style={styles.title}>{title}</AppText> : <View />}
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const BADGE = {
  ok: { color: '#B5EA79', border: '#5E8A4C' },
  go: { color: '#132315', border: '#B5EA79', bg: '#B5EA79' },
  bad: { color: '#FFABA2', border: '#A95C57' },
  warn: { color: '#F3D89A', border: '#8A7A4A' },
  muted: { color: '#9FB1A9', border: '#526256' },
} as const;

/** A small outlined pill (.fc-badge): a spot's status, a verdict, a source. */
export function FcBadge({ label, tone = 'muted' }: { label: string; tone?: keyof typeof BADGE }) {
  const b = BADGE[tone];
  return (
    <View style={[styles.badge, { borderColor: b.border, backgroundColor: 'bg' in b ? b.bg : 'transparent' }]}>
      <AppText style={[styles.badgeText, { color: b.color }]}>{label.toUpperCase()}</AppText>
    </View>
  );
}

export function StatusBadge({ status }: { status?: string }) {
  const { t } = useTranslation();
  const s = STATUS[status ?? ''];
  return <FcBadge label={s ? t(s.key) : status || t('status.notChecked')} tone={s?.tone ?? 'muted'} />;
}

/** Label over value with a line under it (.fc-kv on a phone); nothing when the value is empty. */
export function KeyValue({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.kv}>
      <AppText tone="secondary" style={styles.k}>
        {label}
      </AppText>
      <AppText style={styles.v}>{value}</AppText>
    </View>
  );
}

/** An official quote, kept word for word as published, with its source link (.fc-quote). */
export function Quote({ text, url }: { text?: string; url?: string }) {
  if (!text) return null;
  return (
    <View style={styles.quote}>
      <AppText style={styles.quoteText}>“{text}”</AppText>
      {url ? <LinkText url={url} small /> : null}
    </View>
  );
}

export function shortUrl(url: string): string {
  const m = /^https?:\/\/(?:www\.)?([^/]+)(\/[^?#]*)?/i.exec(url);
  if (!m) return url;
  const path = m[2] && m[2].length > 1 ? m[2].slice(0, 40) : '';
  return m[1] + path;
}

export function LinkText({ url, label, small }: { url: string; label?: string; small?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={() => openLink(url)} accessibilityRole="link" hitSlop={6}>
      <AppText style={{ color: colors.accentText, textDecorationLine: 'underline', fontSize: small ? 11 : 12 }} numberOfLines={2}>
        {label ?? shortUrl(url)}
      </AppText>
    </Pressable>
  );
}

/** A list with round bullets (an <ul>); hazards in red, cautions in yellow. */
export function Bullets({ items, tone }: { items?: (string | undefined)[]; tone?: 'warn' | 'bad' }) {
  const list = (items ?? []).filter(Boolean) as string[];
  if (!list.length) return null;
  const color = tone === 'bad' ? '#FFB4A5' : tone === 'warn' ? '#F3D89A' : undefined;
  return (
    <View style={styles.list}>
      {list.map((text, i) => (
        <View key={i} style={styles.item}>
          <AppText style={[styles.bullet, color ? { color } : null]}>•</AppText>
          <AppText style={[styles.li, color ? { color } : null]}>{tr(text)}</AppText>
        </View>
      ))}
    </View>
  );
}

/** A text shown as its first lines; More opens the rest (dash_ui.js clamp: by length, about 46 characters a line). */
export function Clamp({ text, lines = 3, style }: { text?: string | null; lines?: number; style?: StyleProp<TextStyle> }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const long = text.length > lines * 46;
  return (
    <View style={styles.clamp}>
      <AppText style={[styles.clampText, style]} numberOfLines={long && !open ? lines : undefined}>
        {text}
      </AppText>
      {long ? <More label={tr(open ? 'Less' : 'More')} onPress={() => setOpen(!open)} /> : null}
    </View>
  );
}

function More({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={styles.moreBtn}>
      <AppText style={styles.more}>{label}</AppText>
    </Pressable>
  );
}

/** A closed section: its title, then its content when tapped (.fc-fold). kind 'quote' is the small green one in a card. */
export function Fold({ title, kind, first, children }: { title: string; kind?: 'quote' | 'warn'; first?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const small = kind === 'quote';
  return (
    <View style={small ? styles.foldSmall : [styles.fold, first && styles.foldFirst]}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        style={[styles.foldHead, small && styles.foldHeadSmall]}
      >
        <AppText style={[styles.foldTitle, small && styles.foldTitleSmall, kind === 'warn' && { color: '#F3D89A' }]}>{title}</AppText>
        <AppText tone="secondary" style={[styles.chevron, small && styles.chevronSmall, open && styles.chevronOpen]}>
          ›
        </AppText>
      </Pressable>
      {open ? <View style={styles.foldBody}>{children}</View> : null}
    </View>
  );
}

const MARKS = { reasons: 'number', steps: 'number', checks: '✓', dots: '' } as const;

/** A list cut to its first items, the rest under "+N more" (.fc-reasons, .fc-steps, .fc-checks, .fc-list). */
export function ShortList({ items, show, kind }: { items?: string[]; show: number; kind: keyof typeof MARKS }) {
  const [open, setOpen] = useState(false);
  const all = (items ?? []).filter(Boolean);
  const rest = all.length - show;
  const mark = MARKS[kind];
  return (
    <View style={styles.short}>
      {(open ? all : all.slice(0, show)).map((text, i) => (
        <View key={i} style={[styles.row, kind === 'reasons' && styles.reason]}>
          {kind === 'dots' ? (
            <View style={styles.dot} />
          ) : (
            <View style={[styles.mark, styles[kind]]}>
              <AppText style={[styles.markText, kind === 'checks' && styles.checkText]}>{mark === 'number' ? i + 1 : mark}</AppText>
            </View>
          )}
          <View style={styles.flex}>
            <Clamp text={tr(text)} style={kind === 'reasons' ? styles.reasonText : styles.rowText} />
          </View>
        </View>
      ))}
      {rest > 0 ? <More label={tr(open ? 'Less' : `+${rest} more`)} onPress={() => setOpen(!open)} /> : null}
    </View>
  );
}

const NOTE = {
  ok: { backgroundColor: '#1B3024', borderColor: '#33553C', color: '#B5EA79' },
  warn: { backgroundColor: '#2A2418', borderColor: '#4D4128', color: '#F3D89A' },
  bad: { backgroundColor: '#2E1C1A', borderColor: '#5A2F2A', color: '#FFB4A5' },
};

/** A sentence that must be read, in its own box (.fc-note). */
export function Note({ tone, children }: { tone: keyof typeof NOTE; children: string }) {
  const { color, ...box } = NOTE[tone];
  return (
    <View style={[styles.note, box]}>
      <AppText style={[styles.noteText, { color }]}>{tr(children)}</AppText>
    </View>
  );
}

/** A spot's place in the order of the plan (.fc-rank). */
export function Rank({ n }: { n?: number | string }) {
  return (
    <View style={styles.rank}>
      <AppText style={styles.rankText}>{n ?? '–'}</AppText>
    </View>
  );
}

/** A small filled pill of a report (.fc-meta-item). */
export function MetaItem({ children }: { children: string }) {
  return (
    <View style={styles.meta}>
      <AppText style={styles.metaText} numberOfLines={1}>
        {children}
      </AppText>
    </View>
  );
}

/** A heading inside a card (.fc-card h4): accent, small. */
export function Heading({ children }: { children: string }) {
  return <AppText style={styles.heading}>{children}</AppText>;
}

export function Muted({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <AppText tone="secondary" style={[styles.muted, style]}>
      {typeof children === 'string' ? tr(children) : children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: DASH.card, borderWidth: 1, borderColor: DASH.line, borderRadius: 20, padding: 15, gap: 8, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { flex: 1, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  badge: { alignSelf: 'flex-start', borderRadius: 99, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 3 },
  badgeText: { fontSize: 10, letterSpacing: 0.5 },
  kv: { gap: 4, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#22362F' },
  k: { fontSize: 12 },
  v: { fontSize: 13, color: '#DFE9E3' },
  quote: { borderLeftWidth: 3, borderLeftColor: '#B5EA79', marginVertical: 8, paddingVertical: 8, paddingHorizontal: 13, backgroundColor: '#162824', gap: 5 },
  quoteText: { color: '#D6E4DC', fontSize: 13, lineHeight: 20 },
  list: { gap: 8, paddingLeft: 6 },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bullet: { fontSize: 15, lineHeight: 24 },
  li: { flex: 1, fontSize: 15, lineHeight: 24 },
  heading: { color: '#B5EA79', fontSize: 13, fontWeight: '700', marginTop: 8 },
  muted: { fontSize: 13, lineHeight: 20 },
  flex: { flex: 1, minWidth: 0 },
  clamp: { gap: 3 },
  clampText: { fontSize: 14, lineHeight: 22 },
  moreBtn: { alignSelf: 'flex-start', paddingVertical: 2 },
  more: { color: DASH.lime, fontSize: 12, lineHeight: 18, fontWeight: '600' },
  fold: { borderTopWidth: 1, borderTopColor: '#29403C', paddingTop: 12, paddingBottom: 2 },
  foldFirst: { borderTopWidth: 0, paddingTop: 0 },
  foldSmall: { paddingTop: 2 },
  foldHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  foldHeadSmall: { alignSelf: 'flex-start', gap: 6 },
  foldTitle: { flexShrink: 1, fontSize: 14, lineHeight: 22, fontWeight: '700', color: '#DFE9E3' },
  foldTitleSmall: { fontSize: 12, lineHeight: 18, fontWeight: '600', color: DASH.lime },
  chevron: { marginLeft: 'auto', fontSize: 18, lineHeight: 22 },
  chevronSmall: { marginLeft: 0, fontSize: 14, lineHeight: 18 },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  foldBody: { paddingTop: 10, gap: 8 },
  short: { gap: 9 },
  row: { flexDirection: 'row', gap: 9 },
  rowText: { fontSize: 13.5, lineHeight: 21, color: '#DBE6E0' },
  reason: { gap: 10, borderRadius: 14, backgroundColor: '#132622', paddingVertical: 11, paddingHorizontal: 13 },
  reasonText: { fontSize: 14, lineHeight: 22 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: DASH.lime, marginTop: 8, marginHorizontal: 2 },
  mark: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#22422C' },
  reasons: { width: 20, height: 20, borderRadius: 7, marginTop: 1 },
  steps: { width: 21, height: 21, borderRadius: 11, backgroundColor: '#1D3A2C' },
  checks: { width: 17, height: 17, borderRadius: 9, marginTop: 2 },
  markText: { color: DASH.lime, fontSize: 11, lineHeight: 15, fontWeight: '800' },
  checkText: { fontSize: 10, lineHeight: 13 },
  note: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 11 },
  noteText: { fontSize: 12.5, lineHeight: 19 },
  rank: { width: 22, height: 22, borderRadius: 7, backgroundColor: '#22362F', alignItems: 'center', justifyContent: 'center' },
  rankText: { color: '#CFE3D6', fontSize: 11.5, lineHeight: 15, fontWeight: '800' },
  meta: { maxWidth: '100%', backgroundColor: '#162A26', borderWidth: 1, borderColor: '#29403C', borderRadius: 99, paddingVertical: 3, paddingHorizontal: 9 },
  metaText: { fontSize: 11.5, lineHeight: 17, color: '#C7D6CF' },
});
