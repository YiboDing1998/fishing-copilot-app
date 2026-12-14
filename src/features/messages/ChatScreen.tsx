import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { messagesApi, type DirectMessage } from '@/services/api/messages';
import type { PersonCard } from '@/services/api/people';
import { Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { when } from './when';
import { dialog } from '@/components/ui/dialog';

/** How often an open conversation looks for new messages (the web app's pace). */
const EVERY_MS = 8000;

/** A conversation with one angler. */
export function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [who, setWho] = useState<PersonCard | null>(null);
  const [items, setItems] = useState<DirectMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);

  const load = useCallback(() => {
    messagesApi.thread(id).then(
      (r) => {
        setWho(r.who);
        setItems(r.items);
        setError(null);
      },
      (err: Error) => setError(err.message),
    );
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, EVERY_MS);
      return () => clearInterval(timer);
    }, [load]),
  );
  const count = items?.length ?? 0;
  useEffect(() => {
    if (count) setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [count]);

  const send = async () => {
    const body = words.trim();
    if (!body) return;
    setWords('');
    try {
      setItems(await messagesApi.send(id, body));
    } catch (err) {
      setWords(body);
      dialog(t('common.error'), (err as Error).message);
    }
  };

  const title = (
    <Pressable style={styles.who} onPress={() => router.push({ pathname: '/user/[id]', params: { id } })} accessibilityRole="link">
      {who ? <Avatar name={who.name} url={who.avatar} size={30} /> : null}
      <AppText variant="h3" numberOfLines={1} style={styles.shrink}>
        {who?.name ?? ''}
      </AppText>
    </Pressable>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <NavHeader title="" right={title} />
      {!items ? (
        error ? (
          <ErrorView message={error} onRetry={load} />
        ) : (
          <LoadingView />
        )
      ) : (
        <KeyboardChatScrollView ref={scroll} offset={insets.bottom} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {!items.length ? (
            <AppText variant="caption" tone="secondary" style={styles.center}>
              {t('messages.sayHello', { name: who?.name ?? '' })}
            </AppText>
          ) : null}
          {items.map((m, i) => {
            const day = (x: DirectMessage) => new Date(x.created * 1000).toDateString();
            const head = i === 0 || day(items[i - 1]) !== day(m);
            return (
              <View key={m.id}>
                {head ? (
                  <AppText variant="tiny" tone="secondary" style={styles.center}>
                    {when(m.created)}
                  </AppText>
                ) : null}
                <View
                  style={[
                    styles.bubble,
                    m.mine ? [styles.mine, { backgroundColor: colors.accent }] : [styles.theirs, { backgroundColor: colors.surfaceRaised }],
                  ]}
                >
                  <AppText variant="bodyRegular" tone={m.mine ? 'onAccent' : 'default'}>
                    {m.body}
                  </AppText>
                </View>
              </View>
            );
          })}
        </KeyboardChatScrollView>
      )}
      {/* Moves with the keyboard; its safe-area padding goes under the keyboard. */}
      <KeyboardStickyView
        offset={{ opened: insets.bottom }}
        style={[styles.bar, { paddingBottom: insets.bottom + 8, borderTopColor: colors.divider, backgroundColor: colors.background }]}
      >
        <TextInput
          value={words}
          onChangeText={setWords}
          placeholder={t('messages.placeholder')}
          placeholderTextColor={colors.muted}
          maxLength={1000}
          onSubmitEditing={() => void send()}
          returnKeyType="send"
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
        />
        <Pressable
          onPress={() => void send()}
          disabled={!words.trim()}
          style={[styles.send, { backgroundColor: words.trim() ? colors.accent : colors.surfaceRaised }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.send')}
        >
          <Send size={18} color={words.trim() ? colors.onAccent : colors.muted} />
        </Pressable>
      </KeyboardStickyView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  list: { padding: Spacing.md, gap: 8 },
  center: { textAlign: 'center', marginVertical: 6 },
  bubble: { maxWidth: '78%', borderRadius: Radius.lg, paddingHorizontal: 12, paddingVertical: 8 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, borderRadius: Radius.full, paddingHorizontal: 14, paddingVertical: 9, fontSize: 15 },
  send: { borderRadius: 18, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
