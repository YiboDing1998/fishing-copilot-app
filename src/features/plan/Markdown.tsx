import React, { useMemo } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Link2 } from 'lucide-react-native';
import { appRoute } from '@/services/api/echo';
import { Skin, Typography, useTheme, round } from '@/theme';
import { parseMarkdown, type Inline } from './markdown-parse';

/** Opens http(s) links in the in-app browser and the server's web links (#/c/<id> plans...) as app screens. */
export function openLink(url: string | undefined) {
  const to = appRoute(url);
  if (to) router.push({ pathname: to.pathname as never, params: { id: to.id } });
  else if (url && /^https?:\/\//i.test(url)) void WebBrowser.openBrowserAsync(url);
}

/** The small mark of a web link: a tap opens the page (its name is read out, not shown). */
function LinkMark({ url, label }: { url: string; label: string }) {
  return (
    <Pressable onPress={() => openLink(url)} accessibilityRole="link" accessibilityLabel={label} hitSlop={8} style={styles.mark}>
      <Link2 size={12} color={Skin.grey} strokeWidth={2.2} />
    </Pressable>
  );
}

function Spans({ inline }: { inline: Inline[] }) {
  const { colors } = useTheme();
  return (
    <>
      {inline.map((part, i) => {
        const { url } = part;
        if (url?.startsWith('#'))
          return (
            <Text key={i} style={[styles.inApp, { color: colors.accentText }]} onPress={() => openLink(url)}>
              {part.text}
            </Text>
          );
        return (
          <React.Fragment key={i}>
            {part.cite ? null : <Text style={[part.bold && styles.bold, part.italic && styles.italic]}>{part.text}</Text>}
            {url ? <LinkMark url={url} label={part.text} /> : null}
          </React.Fragment>
        );
      })}
    </>
  );
}

/** An answer's words. Two sizes of heading, one of text; web links are small marks, the app's own (a plan) are words. */
export function Markdown({ text }: { text: string }) {
  const { colors } = useTheme();
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const base = [Typography.bodyRegular, styles.line, { color: colors.text }];
  return (
    <View>
      {blocks.map((b, i) => {
        if (b.type === 'heading')
          return (
            <Text key={i} style={[base, b.level <= 2 ? styles.h2 : styles.h3, i > 0 && styles.section]}>
              <Spans inline={b.inline} />
            </Text>
          );
        // Under a heading the text stands close; between two blocks there is more room.
        const gap = i === 0 ? null : blocks[i - 1].type === 'heading' ? styles.close : styles.apart;
        if (b.type === 'list')
          return (
            <View key={i} style={[styles.list, gap]}>
              {b.items.map((item, j) => (
                <View key={j} style={[styles.item, item.nested && styles.nested]}>
                  <Text style={[base, styles.bullet]}>{item.number ? `${item.number}.` : '•'}</Text>
                  <Text style={[base, styles.flex]}>
                    <Spans inline={item.inline} />
                  </Text>
                </View>
              ))}
            </View>
          );
        if (b.type === 'table')
          return (
            <ScrollView key={i} horizontal showsHorizontalScrollIndicator={false} style={gap}>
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
          <Text key={i} style={[base, gap]}>
            <Spans inline={b.inline} />
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { fontSize: 15.5, lineHeight: 25 },
  h2: { fontSize: 18, lineHeight: 26, fontWeight: '700' },
  h3: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  section: { marginTop: 22 },
  apart: { marginTop: 14 },
  close: { marginTop: 6 },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  inApp: { fontWeight: '600', textDecorationLine: 'underline' },
  list: { gap: 8 },
  item: { flexDirection: 'row' },
  nested: { marginLeft: 20 },
  bullet: { minWidth: 18, paddingRight: 6, color: Skin.grey },
  flex: { flex: 1 },
  // Inside a line of text its foot stands on the letters' baseline: moved down to their middle (the web centres it already)
  mark: {
    width: 20,
    height: 18,
    marginLeft: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Skin.soft,
    transform: [{ translateY: Platform.OS === 'web' ? 0 : 4 }],
  },
  table: { borderWidth: StyleSheet.hairlineWidth, borderRadius: round(8), overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  td: { width: 130, padding: 8 },
});
