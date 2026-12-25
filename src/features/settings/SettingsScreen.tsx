import React, { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Bell, HardDrive, Info, ListFilter, Lock, Palette, ShieldCheck, Smartphone, Sparkles, UserRound, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { EmptyView } from '@/components/ui/state-views';
import { TextField } from '@/components/ui/text-field';
import { useAuthStore } from '@/stores/authStore';
import { useTheme } from '@/theme';
import { PAGES, SECTIONS, searchSettings, type PageId } from './settings-index';

const ICONS: Record<PageId, LucideIcon> = {
  profile: UserRound,
  account: ShieldCheck,
  notifications: Bell,
  appearance: Palette,
  privacy: Lock,
  echo: Sparkles,
  sources: ListFilter,
  permissions: Smartphone,
  storage: HardDrive,
  about: Info,
};

/** Settings home: every settings page by section, a search across all of them, and sign out. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const email = useAuthStore((s) => s.user?.email);
  const signOut = useAuthStore((s) => s.signOut);
  const [query, setQuery] = useState('');
  const hits = searchSettings(query, t);
  const icon = (id: PageId) => {
    const Icon = ICONS[id];
    return <Icon size={18} color={colors.text} />;
  };

  const confirmSignOut = () =>
    Alert.alert(t('settings.signOutAsk'), t('settings.signOutText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.signOut'), style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <Screen header={<NavHeader title={t('settings.title')} />}>
      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t('settings.search')}
        accessibilityLabel={t('settings.search')}
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      {query.trim() ? (
        hits.length ? (
          <RowGroup>
            {hits.map((hit) => (
              <RowItem key={hit.key} icon={icon(hit.pageId)} title={hit.title} subtitle={hit.page} onPress={() => router.push(hit.route)} />
            ))}
          </RowGroup>
        ) : (
          <EmptyView title={t('settings.noResults', { query: query.trim() })} />
        )
      ) : (
        <>
          {SECTIONS.map((section) => (
            <React.Fragment key={section.title}>
              <SectionTitle title={t(section.title)} />
              <RowGroup>
                {section.pages.map((id) => {
                  const page = PAGES[id];
                  return (
                    <RowItem
                      key={id}
                      icon={icon(id)}
                      title={t(page.title)}
                      subtitle={id === 'account' && email ? email : t(page.sub)}
                      onPress={() => router.push(page.route)}
                    />
                  );
                })}
              </RowGroup>
            </React.Fragment>
          ))}
          <Button variant="secondary" label={t('settings.signOut')} onPress={confirmSignOut} style={styles.signOut} />
          <AppText variant="small" tone="secondary" style={styles.version}>
            {t('settings.about.versionLine', { version: Constants.expoConfig?.version ?? '' })}
          </AppText>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  signOut: { marginTop: 8 },
  version: { textAlign: 'center' },
});
