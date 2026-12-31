import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { usePeopleSearch, usePostSearch } from '@/services/queries';
import { Fonts, Radius, Spacing, useTheme } from '@/theme';
import { PersonRow } from '../people/PeopleListScreen';
import { PostGrid } from './PostGrid';

const SIDES = ['posts', 'people'] as const;
// The server is asked once typing pauses this long, not on every letter.
const PAUSE_MS = 350;
const QUERY_MAX = 60;

/**
 * Search: public posts by water, place, fish, method or the angler's name, and anglers by name. A tag on a post
 * opens this page with the tag as the words (?q=).
 */
export function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  // The page stays one on the stack: a tag tapped later brings it forward with new words, and the search starts over.
  return <SearchPage key={q ?? ''} given={q ?? ''} />;
}

function SearchPage({ given }: { given: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [text, setText] = useState(given);
  const [q, setQ] = useState(given.trim());
  const [side, setSide] = useState<(typeof SIDES)[number]>('posts');
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const posts = usePostSearch(side === 'posts' ? q : '');
  const people = usePeopleSearch(side === 'people' ? q : '');
  const found = side === 'posts' ? posts : people;
  const none = found.data && !found.data.length;
  // After a page fails the list stops asking for it on every scroll; the row under the results asks again.
  const more = () => {
    if (side === 'posts' && posts.hasNextPage && !posts.isFetching && !posts.isFetchNextPageError) void posts.fetchNextPage();
  };

  return (
    <Screen
      onEndReached={more}
      header={
        <NavHeader
          title=""
          right={
            <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.text }]}>
              <Search size={18} color={colors.textSecondary} />
              <TextInput
                value={text}
                onChangeText={setText}
                onSubmitEditing={() => setQ(text.trim())}
                placeholder={t('posts.searchPh')}
                placeholderTextColor={colors.muted}
                maxLength={QUERY_MAX}
                autoFocus={!given}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel={t('posts.search')}
                style={[styles.input, { color: colors.text }]}
              />
              {text ? (
                <Pressable onPress={() => setText('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('posts.searchClear')}>
                  <X size={18} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          }
        />
      }
    >
      <View style={styles.sides}>
        {SIDES.map((k) => (
          <Chip key={k} label={t(`posts.searchSide.${k}`)} selected={side === k} onPress={() => setSide(k)} />
        ))}
      </View>
      {!q ? <EmptyView title={t('posts.searchHintTitle')} text={t('posts.searchHintText')} /> : null}
      {q && found.error && !found.data ? <ErrorView message={found.error.message} onRetry={() => void found.refetch()} /> : null}
      {q && !found.data && !found.error ? <LoadingView /> : null}
      {q && none ? <EmptyView title={t('posts.searchNone', { q })} text={t(`posts.searchNoneText.${side}`)} /> : null}
      {q && side === 'posts' && posts.data?.length ? <PostGrid posts={posts.data} /> : null}
      {q && side === 'people' ? people.data?.map((c) => <PersonRow key={c.handle} c={c} />) : null}
      {posts.isFetchingNextPage ? <ActivityIndicator color={colors.text} /> : null}
      {q && side === 'posts' && posts.isFetchNextPageError ? (
        <>
          <AppText tone="bad">{posts.error?.message}</AppText>
          <Button small variant="secondary" label={t('common.retry')} onPress={() => void posts.fetchNextPage()} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The ink outline marks what you type into, as on every field.
  box: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 46,
    borderRadius: Radius.lg,
    borderWidth: 2.5,
    paddingHorizontal: 12,
  },
  // The box around it carries the outline. A browser draws its own focus ring inside the box unless the input's
  // outline is a solid one of no width (the browser's `auto` ring ignores the width).
  input: { flex: 1, minWidth: 0, paddingVertical: 8, fontFamily: Fonts.medium, fontSize: 15, outlineStyle: 'solid', outlineWidth: 0 },
  sides: { flexDirection: 'row', gap: Spacing.sm },
});
