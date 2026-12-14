import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { serverText } from '@/i18n/server-text';
import { useTheme } from '@/theme';
import { STATUS } from '../labels';
import { openLink } from '../Markdown';

/**
 * A Dashboard card as in the web app (.intel-card): a title row with an optional badge, then its content.
 * 'primary' is the recommended spot's green card, 'gaps' the brown "could not be verified" card.
 */
export function IntelCard({
  title,
  right,
  tone,
  children,
  style,
}: {
  title?: string;
  right?: React.ReactNode;
  tone?: 'primary' | 'gaps';
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.card, tone === 'primary' && styles.primary, tone === 'gaps' && styles.gaps, style]}>
      {title || right ? (
        <View style={styles.head}>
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
          <AppText style={[styles.li, color ? { color } : null]}>{serverText(text)}</AppText>
        </View>
      ))}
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
      {typeof children === 'string' ? serverText(children) : children}
    </AppText>
  );
}

export function Metric({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metric, { backgroundColor: colors.surfaceRaised }]}>
      <AppText variant="small" tone="secondary">
        {label}
      </AppText>
      <AppText variant="h3">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#142320', borderWidth: 1, borderColor: '#30433D', borderRadius: 15, padding: 20, gap: 8, minWidth: 0 },
  primary: { borderColor: '#4F7A52', backgroundColor: '#152A23' },
  gaps: { borderColor: '#6B5B3C', backgroundColor: '#221F18' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 17, fontWeight: '700', flexShrink: 1 },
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
  metric: { flexGrow: 1, flexBasis: '45%', borderRadius: 12, padding: 10, gap: 2 },
});
