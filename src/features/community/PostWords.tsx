import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage } from '@/i18n';
import { postsApi, type Post } from '@/services/api/posts';

/** Text in the other language than the app's (posts.js otherLanguage). */
const foreign = (text: string) =>
  currentLanguage() === 'zh' ? !/[一-鿿]/.test(text) && (text.match(/[A-Za-z]{2,}/g) ?? []).length >= 3 : /[一-鿿]/.test(text);

/**
 * A post's note or rig (owner 12/22): the rig, the app's own words, is shown in the reader's language at once; the
 * angler's note stays as written, with "See translation" under it.
 */
export function PostWords({
  post,
  part,
  style,
}: {
  post: Pick<Post, 'note' | 'rig'> & { id?: string };
  part: 'note' | 'rig';
  style: React.ComponentProps<typeof AppText>['style'];
}) {
  const { t } = useTranslation();
  const [on, setOn] = useState(part === 'rig');
  const original = post[part] ?? '';
  const lang = currentLanguage();
  const other = !!post.id && foreign(original); // a catch not saved yet has nothing to translate it with
  const { data, isFetching } = useQuery({
    queryKey: ['post-text', post.id, part, lang, original],
    queryFn: () => postsApi.translate(post.id as string, part, lang),
    enabled: other && on,
    staleTime: Infinity,
  });
  const shown = on && !!data;
  return (
    <>
      <AppText style={style}>{shown ? data : original}</AppText>
      {shown && part === 'rig' ? (
        <AppText tone="secondary" style={styles.auto}>
          {t('posts.translated')}
        </AppText>
      ) : null}
      {other ? (
        <Pressable onPress={() => setOn(!shown)} disabled={isFetching} accessibilityRole="button" hitSlop={6} style={styles.toggle}>
          <AppText tone="accent" style={styles.toggleText}>
            {isFetching ? t('posts.translating') : shown ? t('posts.seeOriginal') : t('posts.seeTranslation')}
          </AppText>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  auto: { fontSize: 11.5, lineHeight: 17 },
  toggle: { alignSelf: 'flex-start', paddingVertical: 4 },
  toggleText: { fontSize: 13, lineHeight: 19 },
});
