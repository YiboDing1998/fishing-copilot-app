import React from 'react';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView } from '@/components/ui/state-views';
import { PersonRow } from '../people/PeopleListScreen';
import { Loaded } from './Loaded';
import { useBlocked, useUnblock } from './queries';

/** People I blocked, with Unblock. Blocking someone is done from their post, comment or profile. */
export function BlockedScreen() {
  const { t } = useTranslation();
  const blocked = useBlocked();
  const unblock = useUnblock();

  return (
    <Screen header={<NavHeader title={t('settings.blocked.title')} />} onRefresh={() => void blocked.refetch()}>
      <AppText tone="secondary">{t('settings.blocked.intro')}</AppText>
      <Loaded query={blocked}>
        {(people) =>
          people.length ? (
            people.map((c) => (
              <PersonRow
                key={c.handle}
                c={c}
                right={
                  <Button
                    small
                    variant="secondary"
                    label={t('settings.blocked.unblock')}
                    onPress={() => unblock.mutate(c.handle)}
                    loading={unblock.isPending && unblock.variables === c.handle}
                  />
                }
              />
            ))
          ) : (
            <EmptyView title={t('settings.blocked.none')} text={t('settings.blocked.noneText')} />
          )
        }
      </Loaded>
    </Screen>
  );
}
