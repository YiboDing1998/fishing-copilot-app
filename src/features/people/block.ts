import { Alert } from 'react-native';
import i18n from '@/i18n';
import { peopleApi } from '@/services/api/people';
import { refreshAfterBlock } from '@/services/queries';

/** Who is blocked or reported: the public id and the name to ask about. */
export type Person = { handle: string; name: string };

const failed = (err: Error) => Alert.alert(i18n.t('common.error'), err.message);

/** Says what a block does, asks, then blocks; `after` runs once the server has done it. */
export function blockPerson(who: Person, after?: () => void) {
  const t = i18n.t.bind(i18n);
  Alert.alert(t('people.blockAsk', { name: who.name }), t('people.blockText'), [
    { text: t('common.cancel'), style: 'cancel' },
    {
      text: t('people.block'),
      style: 'destructive',
      onPress: () =>
        void peopleApi.block(who.handle).then(() => {
          refreshAfterBlock();
          after?.();
        }, failed),
    },
  ]);
}

export function unblockPerson(who: Person, after?: () => void) {
  void peopleApi.unblock(who.handle).then(() => {
    refreshAfterBlock();
    after?.();
  }, failed);
}
