import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { appRoute } from '@/services/api/echo';
import { Spacing, Typography, useTheme } from '@/theme';
import { parseMarkdown, type Inline } from './markdown-parse';

/** Opens http(s) links in the in-app browser and the server's web links (#/c/<id> plans...) as app screens. */
export function openLink(url: string | undefined) {
  const to = appRoute(url);
  if (to) router.push({ pathname: to.pathname as never, params: { id: to.id } });
  else if (url && /^https?:\/\//i.test(url)) void WebBrowser.openBrowserAsync(url);
}

function Spans({ inline }: { inline: Inline[] }) {
  const { colors } = useTheme();
  return (
    <>
      {inline.map((part, i) =>
        part.url ? (
          <Text key={i} style={{ color: colors.accentText, textDecorationLine: 'underline' }} onPress={() => openLink(part.url)}>
            {part.text}
          </Text>
        ) : (
          <Text key={i} style={part.bold ? styles.bold : undefined}>
            {part.text}
          </Text>
        ),
      )}
    </>
  );
}

export function Markdown({ text }: { text: string }) {
  const { colors } = useTheme();
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const base = [Typography.bodyRegular, styles.line, { color: colors.text }];
  return (
    <View style={styles.box}>
      {blocks.map((b, i) => {
        if (b.type === 'heading')
          return (
            <Text key={i} style={[base, Typography.h3, { color: colors.text }]}>
              <Spans inline={b.inline} />
            </Text>
          );
        if (b.type === 'list')
          return (
            <View key={i} style={styles.list}>
              {b.items.map((item, j) => (
                <View key={j} style={styles.item}>
                  <Text style={[base, { color: colors.accentText }]}>•</Text>
                  <Text style={[base, styles.flex]}>
                    <Spans inline={item} />
                  </Text>
                </View>
              ))}
            </View>
          );
        if (b.type === 'table')
          return (
            <ScrollView key={i} horizontal showsHorizontalScrollIndicator={false}>
              <View style={[styles.table, { borderColor: colors.border }]}>
                {[b.head, ...b.rows].map((row, r) => (
                  <View key={r} style={[styles.tr, { borderColor: colors.border, backgroundColor: r === 0 ? colors.surfaceRaised : undefined }]}>
                    {row.map((cell, c) => (
                      <Text key={c} style={[Typography.small, styles.td, { color: colors.text }, r === 0 && styles.bold]}>
                        <Spans inline={cell} />
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          );
        return (
          <Text key={i} style={base}>
            <Spans inline={b.inline} />
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.sm },
  line: { lineHeight: 23 },
  bold: { fontWeight: '700' },
  list: { gap: 4 },
  item: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  td: { width: 130, padding: 8 },
});
