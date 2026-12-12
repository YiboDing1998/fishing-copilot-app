import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { communityApi, FEED_TABS, type FeedTab, type PostCard } from '@/services/api/community';
import { communityConfigured, type Paged } from '@/services/api/v1-client';
import { Spacing } from '@/theme';
import { PostTile } from './PostTile';

/** Two columns, each post added to the shorter one so the columns stay even. */
function columns(posts: PostCard[]): [PostCard[], PostCard[]] {
  const out: [PostCard[], PostCard[]] = [[], []];
  const height = [0, 0];
  for (const p of posts) {
    const side = height[0] <= height[1] ? 0 : 1;
    out[side].push(p);
    height[side] += (p.cover ? p.cover.height / p.cover.width : 1) + 0.4;
  }
  return out;
}

export function CommunityScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<FeedTab>('recommend');
  const [posts, setPosts] = useState<PostCard[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const tileWidth = (width - Spacing.md * 2 - Spacing.sm) / 2;

  const fetchPage = useCallback(
    async (next: string | null) => {
      let near = null;
      if (tab === 'nearby') {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) throw new Error(t('community.needLocation'));
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
        near = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }
      return communityApi.feed(tab, { cursor: next, near });
    },
    [tab, t],
  );

  const show = useCallback((res: Paged<PostCard>, appended: boolean) => {
    setPosts((prev) => (appended && prev ? [...prev, ...res.data] : res.data));
    setCursor(res.page.has_more ? res.page.next_cursor : null);
    setError(null);
  }, []);

  const load = (next: string | null = null) =>
    fetchPage(next)
      .then((res) => show(res, !!next))
      .catch((err: Error) => setError(err.message))
      .finally(() => setMore(false));

  useEffect(() => {
    if (!communityConfigured) return;
    let alive = true;
    fetchPage(null).then(
      (res) => alive && show(res, false),
      (err: Error) => alive && setError(err.message),
    );
    return () => {
      alive = false;
    };
  }, [fetchPage, show]);

  const [left, right] = columns(posts ?? []);
  const open = (id: string) => router.push({ pathname: '/post/[id]', params: { id } });

  return (
    <Screen tabBarSpace onRefresh={() => void load()}>
      <AppText variant="display">{t('community.title')}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FEED_TABS.map((k) => (
          <Chip key={k} label={t(`community.tab.${k}`)} selected={tab === k} onPress={() => {
              if (k === tab) return;
              setPosts(null);
              setTab(k);
            }} />
        ))}
      </ScrollView>
      {!communityConfigured ? <EmptyView title={t('community.notConnectedTitle')} text={t('community.notConnected')} /> : null}
      {communityConfigured && error && !posts ? <ErrorView message={error} onRetry={() => void load()} /> : null}
      {communityConfigured && !posts && !error ? <LoadingView /> : null}
      {posts && !posts.length ? <EmptyView title={t('community.emptyTitle')} text={t('community.empty')} /> : null}
      {posts?.length ? (
        <View style={styles.grid}>
          <View>
            {left.map((p) => (
              <PostTile key={p.id} post={p} width={tileWidth} onPress={() => open(p.id)} />
            ))}
          </View>
          <View>
            {right.map((p) => (
              <PostTile key={p.id} post={p} width={tileWidth} onPress={() => open(p.id)} />
            ))}
          </View>
        </View>
      ) : null}
      {cursor ? (
        <Button
          variant="secondary"
          label={t('community.more')}
          loading={more}
          onPress={() => {
            setMore(true);
            void load(cursor);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Spacing.sm },
  grid: { flexDirection: 'row', justifyContent: 'space-between' },
});
