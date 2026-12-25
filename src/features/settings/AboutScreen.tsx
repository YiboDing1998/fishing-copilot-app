import React from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { FileText, HeartHandshake, ShieldCheck } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/app/brand-mark';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { serverVersion } from '@/services/api/server';
import { Spacing, useTheme } from '@/theme';

/** About: what the app is, the versions of the app and of the server it talks to, the terms, the policy, the credits. */
export function AboutScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const server = useQuery({ queryKey: ['server', 'version'], queryFn: serverVersion });
  const value = (text: string) => (
    <AppText variant="caption" tone="secondary">
      {text}
    </AppText>
  );

  return (
    <Screen header={<NavHeader title={t('settings.about.title')} />}>
      <Card style={styles.hero}>
        <BrandMark size={52} />
        <AppText variant="h1">Fishing Copilot</AppText>
        <AppText tone="secondary" style={styles.center}>
          {t('settings.about.tagline')}
        </AppText>
      </Card>
      <RowGroup>
        <RowItem title={t('settings.about.version')} right={value(Constants.expoConfig?.version ?? '')} />
        <RowItem title={t('settings.about.server')} right={value(server.data ?? '…')} />
      </RowGroup>
      <RowGroup>
        <RowItem
          icon={<FileText size={18} color={colors.text} />}
          title={t('settings.legal.terms.title')}
          onPress={() => router.push('/settings/legal/terms')}
        />
        <RowItem
          icon={<ShieldCheck size={18} color={colors.text} />}
          title={t('settings.legal.privacy.title')}
          onPress={() => router.push('/settings/legal/privacy')}
        />
        <RowItem
          icon={<HeartHandshake size={18} color={colors.text} />}
          title={t('settings.credits.title')}
          subtitle={t('settings.credits.sub')}
          onPress={() => router.push('/settings/credits')}
        />
      </RowGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: Spacing.lg },
  center: { textAlign: 'center' },
});
