import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Post } from '@/services/api/posts';
import { nice } from './post-text';
import { Skin, round } from '@/theme';

/** The orange of a catch, on its tag and its lure (the web app's --tag). */
const TAG = Skin.peri;
const TAG_INK = Skin.ink;

/** The tag over a photo. `guess` is the model's name for the fish, not confirmed yet. */
export function Tag({ name, count, look = 'catch', bottom = 14 }: { name: string; count?: number; look?: 'catch' | 'none' | 'guess'; bottom?: number }) {
  const ink = look === 'catch' ? TAG_INK : look === 'none' ? '#1B2624' : '#FFFFFF';
  return (
    <View style={[styles.tag, styles[look], { bottom }]}>
      {look === 'guess' ? null : <View style={styles.dot} />}
      <AppText numberOfLines={1} style={[styles.name, { color: ink }]}>
        {name}
      </AppText>
      {count && count > 1 ? <AppText style={[styles.count, { color: ink }]}>{`× ${count}`}</AppText> : null}
    </View>
  );
}

/** What a post caught (× how many), or "No catch". */
export function CatchTag({ post }: { post: Post }) {
  const { t } = useTranslation();
  if (post.count) return <Tag name={nice(post.species) || t('posts.catch')} count={post.count} bottom={26} />;
  return <Tag look="none" name={post.species ? t('posts.noSpecies', { species: nice(post.species) }) : t('posts.noCatch')} bottom={26} />;
}

const styles = StyleSheet.create({
  tag: {
    position: 'absolute',
    left: 14,
    maxWidth: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: round(16),
    borderBottomRightRadius: round(16),
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 14,
  },
  catch: { backgroundColor: TAG, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 9, shadowOffset: { width: 0, height: 6 } },
  none: { backgroundColor: '#D9E2DE' },
  guess: { backgroundColor: 'rgba(11,19,20,0.72)', borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.7)' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Skin.main },
  name: { fontSize: 18, lineHeight: 24, fontWeight: '800', letterSpacing: -0.2, flexShrink: 1 },
  count: { fontSize: 13, fontWeight: '700', opacity: 0.75 },
});
