import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { messagesApi, type DirectMessage } from '@/services/api/messages';
import type { PersonCard } from '@/services/api/people';
import { Backdrop, Skin, useTheme, round } from '@/theme';
import { Avatar } from '../people/Avatar';
import { when } from './when';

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
      showError(err);
    }
  };

  const title = (
    <Pressable style={styles.who} onPress={() => router.push({ pathname: '/user/[id]', params: { id } })} accessibilityRole="link">
      {who ? <Avatar name={who.name} url={who.avatar} size={32} /> : null}
      <AppText numberOfLines={1} style={styles.name}>
        {who?.name ?? ''}
      </AppText>
    </Pressable>
  );

  return (
    <Backdrop style={[styles.root]}>
      <NavHeader line title="" right={title} />
      {!items ? (
        error ? (
          <ErrorView message={error} onRetry={load} />
        ) : (
          <LoadingView />
        )
      ) : (
        <KeyboardChatScrollView ref={scroll} offset={insets.bottom} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {!items.length ? (
            <AppText tone="secondary" style={styles.hello}>
              {t('messages.sayHello', { name: who?.name ?? '' })}
            </AppText>
          ) : null}
          {items.map((m, i) => {
            const day = (x: DirectMessage) => new Date(x.created * 1000).toDateString();
            const head = i === 0 || day(items[i - 1]) !== day(m);
            return (
              <View key={m.id}>
                {head ? (
                  <AppText tone="secondary" style={styles.day}>
                    {when(m.created)}
                  </AppText>
                ) : null}
                <View style={[styles.bubble, m.mine ? [styles.mine, { backgroundColor: MINE }] : [styles.theirs, { backgroundColor: colors.surfaceRaised }]]}>
                  <AppText style={[styles.said, m.mine ? styles.mineText : null]}>{m.body}</AppText>
                </View>
              </View>
            );
          })}
        </KeyboardChatScrollView>
      )}
      {/* Moves with the keyboard; its safe-area padding goes under the keyboard. */}
      <KeyboardStickyView
        offset={{ opened: insets.bottom }}
        style={[styles.bar, { paddingBottom: insets.bottom + 8, borderTopColor: colors.divider, backgroundColor: Skin.dock }]}
      >
        <TextInput
          value={words}
          onChangeText={setWords}
          placeholder={t('messages.placeholder')}
          placeholderTextColor={colors.muted}
          maxLength={1000}
          onSubmitEditing={() => void send()}
          returnKeyType="send"
          style={[styles.input, { backgroundColor: colors.surfaceRaised, color: colors.text }]}
        />
        <Pressable
          onPress={() => void send()}
          disabled={!words.trim()}
          style={[styles.send, { backgroundColor: colors.accent }]}
          accessibilityRole="button"
          accessibilityLabel={t('common.send')}
        >
          <Send size={20} color={colors.onAccent} />
        </Pressable>
      </KeyboardStickyView>
    </Backdrop>
  );
}

/** My own bubble (.dm-msg.mine). */
const MINE = Skin.bubble;

const styles = StyleSheet.create({
  root: { flex: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' },
  name: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '700' },
  list: { paddingTop: 14, paddingHorizontal: 14, paddingBottom: 10, gap: 6 },
  hello: { textAlign: 'center', paddingVertical: 40, paddingHorizontal: 20, fontSize: 14, lineHeight: 22 },
  day: { textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 8, marginBottom: 14 },
  bubble: { maxWidth: '76%', borderRadius: round(18), paddingHorizontal: 13, paddingVertical: 9 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  said: { fontSize: 15, lineHeight: 22.5 },
  mineText: { color: Skin.onBubble },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1 },
  input: { flex: 1, minWidth: 0, borderRadius: round(999), paddingHorizontal: 16, paddingVertical: 10, fontSize: 16 },
  send: { borderRadius: round(21), width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
});
