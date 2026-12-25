import { Alert } from 'react-native';
import { router } from 'expo-router';
import i18n from '@/i18n';
import { postsApi, type Post } from '@/services/api/posts';
import { queryClient } from '@/services/query';
import { blockPerson } from '../people/block';
import { showMenu, type MenuItem } from './menu';

type Hooks = {
  /** The post changed (gone: it was deleted, or its angler is now blocked). */
  after: (gone: boolean) => void;
  /** Opens the report sheet for this post. */
  report: () => void;
};

/** The ⋯ menu of a post: Report and Block for someone else's; Edit, Open the plan, Public/Private, Delete for my own. */
export function postMenu(p: Post, { after, report }: Hooks) {
  const t = i18n.t.bind(i18n);
  const fail = (err: unknown) => Alert.alert(t('common.error'), (err as Error).message);
  const author = p.author_handle && !p.sample ? { handle: p.author_handle, name: p.author } : null;
  const items: MenuItem[] = p.mine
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
            Alert.alert(t('posts.deleteAsk'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('posts.delete'), style: 'destructive', onPress: () =>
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
        { label: t('posts.report'), danger: true, go: report },
        // The official account's example posts can be reported but its account cannot be blocked.
        ...(author ? [{ label: t('people.blockName', { name: author.name }), danger: true, go: () => blockPerson(author, () => after(true)) }] : []),
      ];
  showMenu(items);
}
