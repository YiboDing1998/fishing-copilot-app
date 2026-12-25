import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  Bell,
  Check,
  CircleX,
  Gauge,
  Globe,
  Image as ImageIcon,
  LogOut,
  MessageCircle,
  MessageSquarePlus,
  Moon,
  Palette,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/app/top-bar';
import { menu } from '@/components/ui/menu';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { Sheet } from '@/components/ui/sheet';
import { FormInput } from '@/components/ui/form-input';
import { TextField } from '@/components/ui/text-field';
import { currentLanguage, setLanguage } from '@/i18n';
import { echoApi, type Permissions } from '@/services/api/echo';
import { memoryApi, type MemoryState } from '@/services/api/memory';
import { messagesApi } from '@/services/api/messages';
import { useMyPosts, useMyProfile, useQuota } from '@/services/queries';
import { postsApi } from '@/services/api/posts';
import { serverUrl } from '@/services/api/client';
import { pushApi } from '@/services/api/push';
import type { Quota } from '@/services/api/quota';
import * as push from '@/services/push';
import { useAuthStore } from '@/stores/authStore';
import { chooseSkin, Radius, SKIN_NAMES, skinName, Spacing, useTheme, type ThemeMode } from '@/theme';
import { useQueryClient } from '@tanstack/react-query';
import { COMMUNITY_OPEN } from '../community/open';
import { ProfileButton, ProfileHead } from '../people/ProfileHead';
import { CollectionTiles } from './CollectionTiles';
import { dialog } from '@/components/ui/dialog';

const THEMES: ThemeMode[] = ['system', 'dark', 'light'];

export function MeScreen() {
  const { t } = useTranslation();
  const { colors, themeMode, setThemeMode } = useTheme();
  const signOut = useAuthStore((s) => s.signOut);
  const user = useAuthStore((s) => s.user);
  const admin = useAuthStore((s) => s.admin);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const queryClient = useQueryClient();
  const [memory, setMemory] = useState<MemoryState | null>(null);
  const [memoryError, setMemoryError] = useState<string | null>(null);
  const [newFact, setNewFact] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  const [perms, setPerms] = useState<Permissions | null>(null);
  const [personalize, setPersonalize] = useState<boolean | null>(null);
  const [pushOn, setPushOn] = useState(false);
  const [pushNote, setPushNote] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const { data: me } = useMyProfile();
  const { data: myPosts } = useMyPosts();
  const { data: quota } = useQuota();
  const guest = !!user?.guest;
  const publicPosts = (myPosts ?? []).filter((x) => x.visibility === 'public').length;

  const load = useCallback(async () => {
    // The profile, post count and collection tiles show the cache at once; each visit refreshes them behind.
    void queryClient.invalidateQueries({ queryKey: ['people', 'me'] });
    void queryClient.invalidateQueries({ queryKey: ['posts', 'mine'] });
    void queryClient.invalidateQueries({ queryKey: ['collection'] });
    void queryClient.invalidateQueries({ queryKey: ['gear'] });
    void queryClient.invalidateQueries({ queryKey: ['quota'] });
    if (COMMUNITY_OPEN) messagesApi.unread().then(setUnread, () => undefined);
    echoApi.state().then(
      (e) => setPerms(e.permissions),
      () => undefined,
    );
    push.isOn().then(setPushOn, () => undefined);
    postsApi.settings().then(
      (r) => setPersonalize(r.personalize),
      () => undefined,
    );
    try {
      setMemory(await memoryApi.list());
      setMemoryError(null);
    } catch (err) {
      setMemoryError((err as Error).message);
    }
  }, [queryClient]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Notifications on this device, as in the web app: turning on asks the system, registers, and sends a test.
  const switchPush = async (on: boolean) => {
    setPushBusy(true);
    try {
      if (on) {
        await push.turnOn();
        await pushApi.test(currentLanguage());
      } else {
        await push.turnOff();
      }
      setPushNote(null);
    } catch (err) {
      setPushNote((err as Error).message);
    }
    setPushOn(await push.isOn());
    setPushBusy(false);
  };

  const memoryCall = async (fn: () => Promise<MemoryState>) => {
    try {
      setMemory(await fn());
      setMemoryError(null);
    } catch (err) {
      setMemoryError((err as Error).message);
    }
  };

  const confirmForget = () =>
    dialog(t('me.forgetTitle'), t('me.forgetText'), [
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
    <Screen tabBarSpace onRefresh={load} header={<TopBar />}>
      {me ? (
        <ProfileHead
          p={me}
          actions={
            <>
              <ProfileButton label={t('people.editProfile')} onPress={() => router.push('/me/edit')} />
              <ProfileButton label={t('me.myPage')} onPress={() => router.push({ pathname: '/user/[id]', params: { id: me.handle } })} />
            </>
          }
        />
      ) : null}
      <RowGroup>
        <RowItem
          icon={<ImageIcon size={18} color={colors.accentText} />}
          title={t('me.myPosts')}
          subtitle={t('me.myPostsSub', { count: publicPosts })}
          onPress={() => router.push('/me/posts')}
        />
        <RowItem
          icon={<MessageCircle size={18} color={colors.accentText} />}
          title={t('messages.title')}
          subtitle={t(COMMUNITY_OPEN ? 'me.messagesSub' : 'soon.short')}
          onPress={COMMUNITY_OPEN ? () => router.push('/messages') : undefined}
          right={unread ? <View style={[styles.dot, { backgroundColor: colors.bad }]} /> : undefined}
        />
      </RowGroup>

      {quota ? (
        <RowGroup>
          <RowItem
            icon={<Gauge size={18} color={colors.accentText} />}
            title={t('quota.title')}
            subtitle={quotaWords(quota, guest, t)}
            onPress={() => router.push(guest ? '/account' : '/membership')}
          />
        </RowGroup>
      ) : null}

      <SectionTitle title={t('me.collection')} />
      <CollectionTiles />

      <SectionTitle title={t('me.aboutYou')} />
      <AppText tone="secondary" style={styles.about}>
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
        {memory && !memory.items.length ? (
          <AppText tone="secondary" style={styles.none}>
            {t('me.noFacts')}
          </AppText>
        ) : null}
        <View style={[styles.fact, { borderTopColor: colors.divider }]}>
          <FormInput
            value={newFact}
            onChangeText={setNewFact}
            placeholder={t('me.addPh')}
            maxLength={300}
            style={[styles.flex, { backgroundColor: colors.sheet }]}
          />
          <Pressable
            onPress={() => {
              const fact = newFact.trim();
              if (!fact) return;
              setNewFact('');
              void memoryCall(() => memoryApi.add(fact));
            }}
            accessibilityRole="button"
            accessibilityLabel={t('me.add')}
            style={[styles.add, { backgroundColor: colors.iconTile }]}
          >
            <Plus size={18} color={colors.accentText} />
          </Pressable>
        </View>
      </RowGroup>
      {memoryError ? <AppText tone="bad">{memoryError}</AppText> : null}

      {perms ? (
        <>
          <SectionTitle title={t('me.echoMay')} />
          <RowGroup>
            {(['act', 'spend'] as const).map((key) => (
              <RowItem
                key={key}
                title={t(`me.perm.${key}`)}
                subtitle={t('me.permSub')}
                value={perms[key] === 'auto'}
                onValueChange={(v) => {
                  setPerms({ ...perms, [key]: v ? 'auto' : 'ask' });
                  echoApi.setPermission(key, v ? 'auto' : 'ask').catch(() => setPerms(perms));
                }}
              />
            ))}
          </RowGroup>
        </>
      ) : null}

      <SectionTitle title={t('me.settings')} />
      {personalize != null ? (
        <Pressable
          onPress={() => {
            setPersonalize(!personalize);
            postsApi.setPersonalize(!personalize).catch(() => setPersonalize(personalize));
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: personalize }}
          style={styles.check}
        >
          <View style={[styles.box, personalize ? { backgroundColor: colors.accent, borderColor: colors.accent } : { borderColor: colors.border }]}>
            {personalize ? <Check size={14} color={colors.onAccent} strokeWidth={3} /> : null}
          </View>
          <AppText style={styles.flex}>{t('me.personalize')}</AppText>
        </Pressable>
      ) : null}
      <RowGroup>
        <RowItem
          icon={<Bell size={18} color={colors.accentText} />}
          title={t('push.title')}
          subtitle={t(pushNote ?? push.blocker() ?? (pushOn ? 'push.on' : 'push.off'), { defaultValue: pushNote ?? '' })}
          value={pushOn}
          onValueChange={(v) => {
            if (!pushBusy) void switchPush(v);
          }}
        />
        <RowItem
          icon={<Globe size={18} color={colors.accentText} />}
          title={t('me.language')}
          subtitle={currentLanguage() === 'zh' ? '中文' : 'English'}
          onPress={() => setLanguage(currentLanguage() === 'zh' ? 'en' : 'zh')}
        />
        <RowItem
          icon={<Palette size={18} color={colors.accentText} />}
          title={t('me.skin')}
          subtitle={t(`me.skins.${skinName}`)}
          onPress={() =>
            menu(
              t('me.skin'),
              SKIN_NAMES.map((n) => ({ label: t(`me.skins.${n}`), go: () => void chooseSkin(n) })),
            )
          }
        />
        <RowItem
          icon={<Moon size={18} color={colors.accentText} />}
          title={t('me.theme')}
          subtitle={t(`me.themeMode.${themeMode}`)}
          onPress={() => setThemeMode(THEMES[(THEMES.indexOf(themeMode) + 1) % THEMES.length])}
        />
        <RowItem icon={<MessageSquarePlus size={18} color={colors.accentText} />} title={t('feedback.title')} onPress={() => router.push('/feedback')} />
      </RowGroup>

      {/* The admin page and test center stay on the web (owner 12/14): opened in the browser, not rebuilt here. */}
      {admin ? (
        <>
          <SectionTitle title={t('me.admin')} />
          <RowGroup>
            <RowItem
              icon={<Shield size={18} color={colors.accentText} />}
              title={t('me.adminPage')}
              subtitle={t('me.adminSub')}
              onPress={() => void WebBrowser.openBrowserAsync(serverUrl('/admin') ?? '')}
            />
          </RowGroup>
        </>
      ) : null}

      <SectionTitle title={t('me.account')} />
      {user?.email ? (
        <AppText tone="secondary" style={styles.note}>
          {user.email}
        </AppText>
      ) : null}
      <RowGroup>
        {guest ? (
          <RowItem
            icon={<UserPlus size={18} color={colors.accentText} />}
            title={t('guest.signUp')}
            subtitle={t('guest.signUpSub')}
            onPress={() => router.push('/account')}
          />
        ) : (
          <RowItem icon={<LogOut size={18} color={colors.accentText} />} title={t('me.signOut')} onPress={() => void signOut()} />
        )}
        <RowItem icon={<Trash2 size={18} color={colors.warn} />} tone="warn" title={t('me.forget')} subtitle={t('me.forgetSub')} onPress={confirmForget} />
        <RowItem
          icon={<CircleX size={18} color={colors.bad} />}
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
        footer={
          <Button
            variant="secondary"
            label={t('me.deleteConfirm')}
            onPress={confirmDelete}
            loading={busy}
            disabled={!guest && !password}
            style={{ borderColor: colors.bad }}
          />
        }
      >
        <AppText>{t('me.deleteText')}</AppText>
        {guest ? null : <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />}
        {deleteError ? <AppText tone="bad">{deleteError}</AppText> : null}
      </Sheet>
    </Screen>
  );
}

/** What is left, and what to do when it is gone. Subscriptions cannot be bought yet. */
function quotaWords(q: Quota, guest: boolean, t: TFunction): string {
  if (q.unlimited) return t('quota.unlimited');
  if (q.status === 'safety_limit') return t('quota.safety');
  const left = q.plans_left ? t('quota.left', { percent: q.remaining_percent, plans: q.plans_left }) : t('quota.low', { percent: q.remaining_percent });
  return [left, q.plans_left ? '' : t(guest ? 'quota.signUp' : 'quota.subscribe'), q.enforced ? '' : t('quota.counting')].filter(Boolean).join(' ');
}

const styles = StyleSheet.create({
  dot: { width: 9, height: 9, borderRadius: 5 },
  flex: { flex: 1, minWidth: 0 },
  note: { fontSize: 13, marginBottom: -4 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  box: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  about: { fontSize: 13, lineHeight: 20, marginTop: -6 },
  none: { fontSize: 13, lineHeight: 20, paddingHorizontal: 14, paddingVertical: 10 },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  add: { width: 44, height: 44, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
});
