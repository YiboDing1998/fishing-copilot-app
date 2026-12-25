import React, { useState } from 'react';
import { Alert } from 'react-native';
import { KeyRound, Mail, MonitorSmartphone, UserX } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { authApi } from '@/services/api/auth';
import { useAuthStore } from '@/stores/authStore';
import { useTheme } from '@/theme';
import { newPasswordProblem } from './password';

/** Account & security: the sign-in email, change password, sign out other devices, delete the account. */
export function AccountScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const email = useAuthStore((s) => s.user?.email);
  const [sheet, setSheet] = useState<'password' | 'delete' | null>(null);
  const fail = (err: Error) => Alert.alert(t('common.error'), err.message);

  const signOutOthers = () =>
    Alert.alert(t('settings.account.othersAsk'), t('settings.account.othersText'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.account.others'),
        style: 'destructive',
        onPress: () => void authApi.revokeOtherSessions().then(() => Alert.alert(t('settings.account.othersDone')), fail),
      },
    ]);

  return (
    <Screen header={<NavHeader title={t('settings.account.title')} />}>
      <RowGroup>
        <RowItem icon={<Mail size={18} color={colors.text} />} title={t('settings.account.email')} subtitle={email} />
        <RowItem
          icon={<KeyRound size={18} color={colors.text} />}
          title={t('settings.account.password')}
          subtitle={t('settings.account.passwordSub')}
          onPress={() => setSheet('password')}
        />
        <RowItem
          icon={<MonitorSmartphone size={18} color={colors.text} />}
          title={t('settings.account.others')}
          subtitle={t('settings.account.othersSub')}
          onPress={signOutOthers}
        />
      </RowGroup>
      <AppText variant="small" tone="secondary">
        {t('settings.account.emailNote')}
      </AppText>
      <RowGroup>
        <RowItem
          icon={<UserX size={18} color={colors.bad} />}
          tone="bad"
          title={t('settings.account.delete')}
          subtitle={t('settings.account.deleteSub')}
          onPress={() => setSheet('delete')}
        />
      </RowGroup>
      <PasswordSheet visible={sheet === 'password'} onClose={() => setSheet(null)} />
      <DeleteSheet visible={sheet === 'delete'} onClose={() => setSheet(null)} />
    </Screen>
  );
}

function PasswordSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    // Passwords do not wait in memory for the next time the sheet opens.
    setCurrent('');
    setNext('');
    setAgain('');
    setError(null);
    onClose();
  };
  const save = async () => {
    const problem = newPasswordProblem(current, next, again);
    if (problem) return setError(t(`settings.account.${problem}`));
    setBusy(true);
    setError(null);
    try {
      await authApi.changePassword(current, next);
      close();
      Alert.alert(t('settings.account.changed'), t('settings.account.changedText'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title={t('settings.account.password')}
      onClose={close}
      footer={<Button label={t('settings.account.password')} onPress={save} loading={busy} disabled={!current || !next || !again} />}
    >
      <TextField label={t('settings.account.current')} value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <TextField
        label={t('settings.account.new')}
        placeholder={t('settings.account.newHint')}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        autoComplete="new-password"
      />
      <TextField label={t('settings.account.again')} value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" />
      {error ? <AppText tone="bad">{error}</AppText> : null}
    </Sheet>
  );
}

function DeleteSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setPassword('');
    setError(null);
    onClose();
  };
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password); // signs the app out: the sign-in page replaces this one
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title={t('settings.account.delete')}
      onClose={close}
      footer={
        <Button
          variant="secondary"
          label={t('settings.account.deleteConfirm')}
          onPress={confirm}
          loading={busy}
          disabled={!password}
          style={{ borderColor: colors.bad }}
        />
      }
    >
      <Card>
        <AppText>{t('settings.account.deleteText')}</AppText>
      </Card>
      <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
      {error ? <AppText tone="bad">{error}</AppText> : null}
    </Sheet>
  );
}
