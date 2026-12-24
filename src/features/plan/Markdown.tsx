import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { appRoute } from '@/services/api/echo';
import { Skin, Spacing, Typography, useTheme, round } from '@/theme';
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

/** `plain` is Echo's thread: small headings, no line under them, white bullets. A spot page's answers have the bigger ones. */
export function Markdown({ text, plain }: { text: string; plain?: boolean }) {
  const { colors } = useTheme();
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const base = [Typography.bodyRegular, styles.line, { color: colors.text }];
  return (
    <View style={styles.box}>
      {blocks.map((b, i) => {
        if (b.type === 'heading')
          return (
            <Text key={i} style={[base, styles.heading, !plain && b.level <= 2 && styles.h2, !plain && b.level === 3 && styles.h3]}>
              <Spans inline={b.inline} />
            </Text>
          );
        if (b.type === 'list')
          return (
            <View key={i} style={styles.list}>
              {b.items.map((item, j) => (
                <View key={j} style={styles.item}>
                  <Text style={[base, plain ? null : { color: colors.accentText }]}>•</Text>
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
  // style.css .msg.assistant .answer at the phone's width
  box: { gap: 14 },
  line: { fontSize: 14, lineHeight: 24 },
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: Skin.ink, marginTop: 8 },
  h3: { fontSize: 19, lineHeight: 26 },
  h2: { fontSize: 20, lineHeight: 27, borderBottomWidth: 1, borderBottomColor: Skin.line, paddingBottom: 10 },
  bold: { fontWeight: '700', color: Skin.ink },
  list: { gap: 6 },
  item: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: round(8), overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  td: { width: 130, padding: 8 },
});
