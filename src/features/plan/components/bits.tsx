import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Fonts, Radius, Spacing, useTheme } from '@/theme';
import { STATUS } from '../labels';
import { openLink } from '../Markdown';

export function StatusBadge({ status }: { status?: string }) {
  const { t } = useTranslation();
  const s = STATUS[status ?? ''];
  return <Badge label={s ? t(s.key) : status || t('status.notChecked')} tone={s?.tone ?? 'muted'} />;
}

/** Label / value on one row; nothing when the value is empty. */
export function KeyValue({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.kv}>
      <AppText variant="small" tone="secondary">
        {label}
      </AppText>
      <AppText>{value}</AppText>
    </View>
  );
}

/** An official quote, kept word for word as published, with its source link. */
export function Quote({ text, url }: { text?: string; url?: string }) {
  const { colors } = useTheme();
  if (!text) return null;
  return (
    <View style={[styles.quote, { borderLeftColor: colors.text, backgroundColor: colors.surfaceRaised }]}>
      <AppText variant="small">“{text}”</AppText>
      {url ? <LinkText url={url} /> : null}
    </View>
  );
}

export function shortUrl(url: string): string {
  const m = /^https?:\/\/(?:www\.)?([^/]+)(\/[^?#]*)?/i.exec(url);
  if (!m) return url;
  const path = m[2] && m[2].length > 1 ? m[2].slice(0, 32) : '';
  return m[1] + path;
}

export function LinkText({ url, label }: { url: string; label?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={() => openLink(url)} accessibilityRole="link" hitSlop={6}>
      <AppText variant="small" style={{ color: colors.accentText, textDecorationLine: 'underline' }} numberOfLines={1}>
        {label ?? shortUrl(url)}
      </AppText>
    </Pressable>
  );
}

export function Bullets({ items, tone }: { items?: (string | undefined)[]; tone?: 'warn' | 'bad' }) {
  const { colors } = useTheme();
  const list = (items ?? []).filter(Boolean) as string[];
  if (!list.length) return null;
  const dot = tone === 'bad' ? colors.bad : tone === 'warn' ? colors.warn : colors.accentText;
  return (
    <View style={styles.list}>
      {list.map((text, i) => (
        <View key={i} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: dot }]} />
          <AppText style={styles.flex} tone={tone ?? 'default'}>
            {text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function Heading({ children }: { children: string }) {
  return (
    <AppText variant="caption" tone="accent" style={styles.heading}>
      {children}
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
  kv: { gap: 2 },
  quote: { borderLeftWidth: 4, borderRadius: Radius.sm, padding: Spacing.sm + 4, gap: 6 },
  list: { gap: 6 },
  item: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 2, marginTop: 8 },
  flex: { flex: 1 },
  heading: { marginTop: Spacing.xs, fontFamily: Fonts.black, fontSize: 13.5, textTransform: 'uppercase', letterSpacing: 0.6 },
  metric: { flexGrow: 1, flexBasis: '45%', borderRadius: Radius.md, padding: Spacing.sm + 4, gap: 2 },
});
