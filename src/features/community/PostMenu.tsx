import { router } from 'expo-router';
import i18n from '@/i18n';
import { postsApi, type Post } from '@/services/api/posts';
import { queryClient } from '@/services/query';
import { showError as fail } from '@/components/app/show-error';
import { dialog } from '@/components/ui/dialog';
import { menu, type MenuItem } from '@/components/ui/menu';
import { COMMUNITY_OPEN } from './open';

/** The ⋯ menu of a post: Report for someone else's; Open the plan, Public/Private, Delete for my own. */
export function postMenu(p: Post, after: (gone: boolean) => void) {
  const t = i18n.t.bind(i18n);
  const items: MenuItem[] = p.mine
    ? [
        { label: t('posts.edit'), go: () => router.push({ pathname: '/log', params: { edit: p.id } }) },
        ...(p.conversation_id
          ? [{ label: t('posts.openPlan'), go: () => router.push({ pathname: '/spot/[id]', params: { id: p.conversation_id as string, plan_job_id: p.plan_job_id || undefined } }) }]
          : []),
        // Made public, the server shows it to others at once: not while the community is closed
        ...(COMMUNITY_OPEN || p.visibility === 'public'
          ? [
              {
                label: t(p.visibility === 'public' ? 'posts.makePrivate' : 'posts.makePublic'),
                go: () => postsApi.setVisibility(p.id, p.visibility === 'public' ? 'private' : 'public').then(() => after(false), fail),
              },
            ]
          : []),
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
  menu(t('posts.more'), items);
}
