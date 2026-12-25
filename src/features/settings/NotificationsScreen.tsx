import React from 'react';
import { CalendarClock, Fish, IdCard, MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { REMINDER_KINDS } from '@/services/api/echo';
import { useTheme } from '@/theme';
import { Loaded } from './Loaded';
import { useReminderPrefs, useSetReminder } from './queries';

const ICONS = { spots: MapPin, licenses: IdCard, seasons: Fish, trip: CalendarClock };

/**
 * Notifications & reminders: which of Echo's four kinds of reminders this account gets. They show on the Echo page;
 * the same switches will decide what is pushed to the phone once the server can push to the app (docs/decisions.md).
 */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const prefs = useReminderPrefs();
  const set = useSetReminder();

  return (
    <Screen header={<NavHeader title={t('settings.notifications.title')} />}>
      <AppText tone="secondary">{t('settings.notifications.intro')}</AppText>
      <Loaded query={prefs}>
        {(data) => (
          <RowGroup>
            {REMINDER_KINDS.map((kind) => {
              const Icon = ICONS[kind];
              return (
                <RowItem
                  key={kind}
                  icon={<Icon size={18} color={colors.text} />}
                  title={t(`settings.notifications.${kind}.title`)}
                  subtitle={t(`settings.notifications.${kind}.sub`)}
                  value={data.prefs[kind]}
                  onValueChange={(on) => set.mutate({ [kind]: on })}
                />
              );
            })}
          </RowGroup>
        )}
      </Loaded>
      <AppText variant="small" tone="secondary">
        {t('settings.notifications.pushNote')}
      </AppText>
    </Screen>
  );
}
