import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Globe, ListFilter, LogOut, Moon, Plus, Sparkles, Trash2, UserX, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { currentLanguage, setLanguage } from '@/i18n';
import { memoryApi, type MemoryState } from '@/services/api/memory';
import { useAuthStore } from '@/stores/authStore';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Radius, Spacing, useTheme, type ThemeMode } from '@/theme';
import { useCollectionStore } from '../collection/collectionStore';
import { CollectionTiles } from './CollectionTiles';

const THEMES: ThemeMode[] = ['system', 'dark', 'light'];

export function MeScreen() {
  const { t } = useTranslation();
  const { colors, themeMode, setThemeMode } = useTheme();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const loadCollection = useCollectionStore((s) => s.load);
  const sourcesOn = useResearchPrefs((s) => s.enabled.length);
  const [memory, setMemory] = useState<MemoryState | null>(null);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const [newFact, setNewFact] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = user?.name || (user?.email ?? '').split('@')[0];

  const load = useCallback(async () => {
    void loadCollection();
    try {
      setMemory(await memoryApi.list());
      setMemoryError(null);
    } catch (err) {
      setMemoryError((err as Error).message);
    }
  }, [loadCollection]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const memoryCall = async (fn: () => Promise<MemoryState>) => {
    try {
      setMemory(await fn());
      setMemoryError(null);
    } catch (err) {
      setMemoryError((err as Error).message);
    }
  };

  const confirmForget = () =>
    Alert.alert(t('me.forgetTitle'), t('me.forgetText'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('me.forget'), style: 'destructive', onPress: () => void memoryCall(memoryApi.forgetAll) },
    ]);

  const confirmDelete = async () => {
    setBusy(true);
    setDeleteError(null);
    try {
      await deleteAccount(password);
    } catch (err) {
      const message = (err as Error).message;
      setDeleteError(t(message, { defaultValue: message }));
    } finally {
      setBusy(false);
    }
  };


  return (
    <Screen tabBarSpace onRefresh={load}>
      <AppText variant="display">{t('me.title')}</AppText>
      <View style={[styles.profile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <AppText variant="h2" tone="onAccent">
            {(name || '?').charAt(0).toUpperCase()}
          </AppText>
        </View>
        <View style={styles.flex}>
          <AppText variant="h3">{name}</AppText>
          <AppText variant="small" tone="secondary">
            {user?.email}
          </AppText>
        </View>
      </View>

      <SectionTitle title={t('me.collection')} />
      <CollectionTiles />

      <SectionTitle title={t('me.aboutYou')} />
      <AppText variant="small" tone="secondary">
        {t('me.aboutNote')}
      </AppText>
      <RowGroup>
        <RowItem
          icon={<Sparkles size={18} color={colors.accentText} />}
          title={t('me.learn')}
          subtitle={t('me.learnSub')}
          value={!!memory?.enabled}
          onValueChange={(v) => void memoryCall(() => memoryApi.setEnabled(v))}
        />
        {(memory?.items ?? []).map((m) => (
          <View key={m.id} style={[styles.fact, { borderTopColor: colors.divider }]}>
            <AppText style={styles.flex}>{m.fact}</AppText>
            <Pressable
              onPress={() => void memoryCall(() => memoryApi.remove(m.id))}
              accessibilityRole="button"
              accessibilityLabel={t('me.removeFact')}
              hitSlop={8}
            >
              <X size={16} color={colors.textSecondary} />
            </Pressable>
          </View>
        ))}
        <View style={[styles.fact, { borderTopColor: colors.divider }]}>
          <TextField value={newFact} onChangeText={setNewFact} placeholder={t('me.addPh')} maxLength={300} />
          <Pressable
            onPress={() => {
              const fact = newFact.trim();
              if (!fact) return;
              setNewFact('');
              void memoryCall(() => memoryApi.add(fact));
            }}
            accessibilityRole="button"
            accessibilityLabel={t('me.add')}
            style={[styles.add, { backgroundColor: colors.accent }]}
          >
            <Plus size={18} color={colors.onAccent} />
          </Pressable>
        </View>
      </RowGroup>
      {memoryError ? <AppText tone="bad">{memoryError}</AppText> : null}

      <SectionTitle title={t('me.settings')} />
      <RowGroup>
        <RowItem
          icon={<ListFilter size={18} color={colors.accentText} />}
          title={t('sources.title')}
          subtitle={t('sources.summary', { count: sourcesOn })}
          onPress={() => router.push('/sources')}
        />
        <RowItem
          icon={<Globe size={18} color={colors.accentText} />}
          title={t('me.language')}
          subtitle={currentLanguage() === 'zh' ? '中文' : 'English'}
          onPress={() => setLanguage(currentLanguage() === 'zh' ? 'en' : 'zh')}
        />
        <RowItem
          icon={<Moon size={18} color={colors.accentText} />}
          title={t('me.theme')}
          subtitle={t(`me.themeMode.${themeMode}`)}
          onPress={() => setThemeMode(THEMES[(THEMES.indexOf(themeMode) + 1) % THEMES.length])}
        />
      </RowGroup>

      <SectionTitle title={t('me.account')} />
      <RowGroup>
        <RowItem icon={<LogOut size={18} color={colors.text} />} title={t('me.signOut')} onPress={() => void signOut()} />
        <RowItem icon={<Trash2 size={18} color={colors.warn} />} tone="warn" title={t('me.forget')} subtitle={t('me.forgetSub')} onPress={confirmForget} />
        <RowItem
          icon={<UserX size={18} color={colors.bad} />}
          tone="bad"
          title={t('me.delete')}
          subtitle={t('me.deleteSub')}
          onPress={() => {
            setPassword('');
            setDeleteError(null);
            setDeleting(true);
          }}
        />
      </RowGroup>

      <Sheet
        visible={deleting}
        title={t('me.delete')}
        onClose={() => setDeleting(false)}
        footer={<Button variant="secondary" label={t('me.deleteConfirm')} onPress={confirmDelete} loading={busy} disabled={!password} style={{ borderColor: colors.bad }} />}
      >
        <AppText>{t('me.deleteText')}</AppText>
        <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
        {deleteError ? <AppText tone="bad">{deleteError}</AppText> : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, padding: Spacing.md, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  add: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
