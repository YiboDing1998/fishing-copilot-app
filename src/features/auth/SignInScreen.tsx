import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/app/brand-mark';
import { LanguageSwitch } from '@/components/app/language-switch';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { useAuthStore } from '@/stores/authStore';
import { Spacing, useTheme } from '@/theme';

export function SignInScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const codeRequired = useAuthStore((s) => s.signupCodeRequired);
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const up = mode === 'signup';

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (up) await signUp(email, password, code);
      else await signIn(email, password);
      setPassword('');
    } catch (err) {
      const message = (err as Error).message;
      setError(t(message, { defaultValue: message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.md }]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={Spacing.lg}
      >
        <View style={styles.top}>
          <LanguageSwitch />
        </View>
        <View style={styles.hero}>
          <BrandMark size={56} />
          <AppText variant="display">Fishing Copilot</AppText>
          <AppText tone="secondary" style={styles.center}>
            {t(up ? 'auth.leadSignUp' : 'auth.leadSignIn')}
          </AppText>
        </View>
        <View style={styles.tabs}>
          <Chip label={t('auth.signIn')} selected={!up} onPress={() => setMode('signin')} />
          <Chip label={t('auth.createAccount')} selected={up} onPress={() => setMode('signup')} />
        </View>
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        <TextField
          label={t('auth.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={up ? 'new-password' : 'current-password'}
          textContentType={up ? 'newPassword' : 'password'}
          onSubmitEditing={submit}
        />
        {up && codeRequired ? <TextField label={t('auth.inviteCode')} value={code} onChangeText={setCode} autoCapitalize="none" /> : null}
        {error ? (
          <AppText tone="bad" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <Button label={t(up ? 'auth.createAccount' : 'auth.signIn')} onPress={submit} loading={busy} />
        <AppText variant="small" tone="secondary" style={styles.center}>
          {t('auth.betaNote')}
        </AppText>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
  top: { alignItems: 'flex-end' },
  hero: { alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.lg },
  tabs: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'center' },
  center: { textAlign: 'center' },
});
