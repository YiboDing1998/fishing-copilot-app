import React, { useState } from 'react';
import { Image } from 'expo-image';
import { Database, Images } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { cachedPagesBytes, clearCachedPages } from '@/services/query';
import { useTheme } from '@/theme';

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/**
 * Storage & cache: what the app keeps on this phone so pages open at once, and a button that drops it. Posts, catches
 * and plans live on the server and are not touched. The picture cache has no size here: expo-image does not report one.
 */
export function StorageScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [bytes, setBytes] = useState(cachedPagesBytes);
  const [busy, setBusy] = useState(false);
  const [cleared, setCleared] = useState(false);

  const clear = async () => {
    setBusy(true);
    await Promise.all([clearCachedPages(), Image.clearDiskCache(), Image.clearMemoryCache()]);
    setBytes(cachedPagesBytes());
    setBusy(false);
    setCleared(true);
  };

  return (
    <Screen header={<NavHeader title={t('settings.storage.title')} />}>
      <AppText tone="secondary">{t('settings.storage.intro')}</AppText>
      <RowGroup>
        <RowItem
          icon={<Database size={18} color={colors.text} />}
          title={t('settings.storage.pages')}
          subtitle={t('settings.storage.pagesSub')}
          right={
            <AppText variant="caption" tone="secondary">
              {size(bytes)}
            </AppText>
          }
        />
        <RowItem icon={<Images size={18} color={colors.text} />} title={t('settings.storage.pictures')} subtitle={t('settings.storage.picturesSub')} />
      </RowGroup>
      <Button variant="secondary" label={t('settings.storage.clear')} onPress={clear} loading={busy} />
      <AppText variant="small" tone={cleared ? 'ok' : 'secondary'}>
        {t(cleared ? 'settings.storage.cleared' : 'settings.storage.note')}
      </AppText>
    </Screen>
  );
}
