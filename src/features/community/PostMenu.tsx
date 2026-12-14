import { ActionSheetIOS, Platform } from 'react-native';
import { router } from 'expo-router';
import i18n from '@/i18n';
import { postsApi, type Post } from '@/services/api/posts';
import { queryClient } from '@/services/query';
import { dialog } from '@/components/ui/dialog';

type Item = { label: string; go: () => void; danger?: boolean };

/** The ⋯ menu of a post: Report for someone else's; Open the plan, Public/Private, Delete for my own. */
export function postMenu(p: Post, after: (gone: boolean) => void) {
  const t = i18n.t.bind(i18n);
  const fail = (err: unknown) => dialog(t('common.error'), (err as Error).message);
  const items: Item[] = p.mine
    ? [
        { label: t('posts.edit'), go: () => router.push({ pathname: '/log', params: { edit: p.id } }) },
        ...(p.conversation_id
          ? [{ label: t('posts.openPlan'), go: () => router.push({ pathname: '/spot/[id]', params: { id: p.conversation_id as string } }) }]
          : []),
        {
          label: t(p.visibility === 'public' ? 'posts.makePrivate' : 'posts.makePublic'),
          go: () => postsApi.setVisibility(p.id, p.visibility === 'public' ? 'private' : 'public').then(() => after(false), fail),
        },
        {
          label: t('posts.delete'),
          danger: true,
          go: () =>
            dialog(t('posts.deleteAsk'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('posts.delete'),
                style: 'destructive',
                onPress: () =>
                  void postsApi.remove(p.id).then(() => {
                    void queryClient.invalidateQueries({ queryKey: ['posts'] });
                    void queryClient.invalidateQueries({ queryKey: ['collection'] });
                    after(true);
                  }, fail),
              },
            ]),
        },
      ]
    : [
        {
          label: t('posts.report'),
          danger: true,
          go: () =>
            dialog(t('posts.reportAsk'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('posts.report'), style: 'destructive', onPress: () => void postsApi.report(p.id).then(() => dialog(t('posts.reported')), fail) },
            ]),
        },
      ];
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...items.map((i) => i.label), t('common.cancel')],
        cancelButtonIndex: items.length,
        destructiveButtonIndex: items.map((i, k) => (i.danger ? k : -1)).filter((k) => k >= 0),
      },
      (k) => items[k]?.go(),
    );
    return;
  }
  dialog(t('posts.more'), undefined, [
    ...items.map((i) => ({ text: i.label, style: i.danger ? ('destructive' as const) : ('default' as const), onPress: i.go })),
    { text: t('common.cancel'), style: 'cancel' as const },
  ]);
}
