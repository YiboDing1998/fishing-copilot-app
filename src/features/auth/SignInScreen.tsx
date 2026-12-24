import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/app/brand-mark';
import { LanguageSwitch } from '@/components/app/language-switch';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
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
  const guest = useAuthStore((s) => !!s.user?.guest);
  const guestOpen = useAuthStore((s) => s.guestOpen);
  const openAsGuest = useAuthStore((s) => s.openAsGuest);
  // A guest comes here to sign up, unless the phone already has an account (_layout.tsx).
  const asked = useLocalSearchParams<{ mode?: string }>().mode;
  const [mode, setMode] = useState<'signin' | 'signup'>(guest && asked !== 'signin' ? 'signup' : 'signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const up = mode === 'signup';

  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (err) {
      const message = (err as Error).message;
      setError(t(message, { defaultValue: message }));
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(() => {
      if (!up) return signIn(email, password);
      return signUp(email, password, code).then(() => {
        if (guest) router.back(); // to the page that sent the guest here
      });
    });

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 24 }]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={Spacing.lg}
      >
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.language}>
            <LanguageSwitch />
          </View>
          <BrandMark size={48} />
          <AppText style={styles.title}>{t('app.brand')}</AppText>
          <AppText tone="secondary" style={styles.lead}>
            {t(guest ? (up ? 'guest.leadSignUp' : 'guest.leadSignIn') : up ? 'auth.leadSignUp' : 'auth.leadSignIn')}
          </AppText>
          <View style={[styles.tabs, { backgroundColor: colors.sheet, borderColor: colors.border }]} accessibilityRole="tablist">
            {(['signin', 'signup'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
                style={[styles.tab, mode === m ? { backgroundColor: colors.userBubble } : null]}
              >
                <AppText tone={mode === m ? 'default' : 'secondary'} style={styles.tabText}>
                  {t(m === 'signin' ? 'auth.signIn' : 'auth.createAccount')}
                </AppText>
              </Pressable>
            ))}
          </View>
          <Labelled label={t('auth.email')}>
            <TextField
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              accessibilityLabel={t('auth.email')}
              style={styles.input}
            />
          </Labelled>
          <Labelled label={t('auth.password')}>
            <TextField
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={up ? 'new-password' : 'current-password'}
              textContentType={up ? 'newPassword' : 'password'}
              onSubmitEditing={submit}
              accessibilityLabel={t('auth.password')}
              style={styles.input}
            />
          </Labelled>
          {up && codeRequired ? (
            <Labelled label={t('auth.inviteCode')}>
              <TextField value={code} onChangeText={setCode} autoCapitalize="none" accessibilityLabel={t('auth.inviteCode')} style={styles.input} />
            </Labelled>
          ) : null}
          <Button label={t(up ? 'auth.createAccount' : 'auth.signIn')} onPress={submit} loading={busy} style={styles.submit} />
          {guest ? (
            <Button variant="secondary" label={t('guest.later')} onPress={() => router.back()} style={styles.other} />
          ) : guestOpen ? (
            <Button variant="secondary" label={t('guest.open')} onPress={() => run(openAsGuest)} disabled={busy} style={styles.other} />
          ) : null}
          <AppText accessibilityLiveRegion="polite" style={[styles.message, { color: colors.badText }]}>
            {error}
          </AppText>
          <AppText tone="secondary" style={styles.beta}>
            {t('auth.betaNote')}
          </AppText>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <AppText style={styles.label}>{label}</AppText>
      <View>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: { borderWidth: 1, borderRadius: 16, padding: 34 },
  language: { position: 'absolute', top: 18, right: 18 },
  title: { marginTop: 24, fontSize: 24, lineHeight: 37, fontWeight: '700', letterSpacing: -1.3 },
  lead: { marginTop: 12, fontSize: 15, lineHeight: 23 },
  tabs: { flexDirection: 'row', gap: 4, marginTop: 20, padding: 4, borderWidth: 1, borderRadius: 11 },
  tab: { flex: 1, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 15, fontWeight: '600' },
  field: { marginTop: 16, gap: 8 },
  label: { fontSize: 15, lineHeight: 23, fontWeight: '600' },
  input: { minHeight: 50, padding: 12 },
  submit: { marginTop: 20, borderRadius: 9 },
  other: { marginTop: 10, borderRadius: 9 },
  message: { marginTop: 13, minHeight: 20, fontSize: 13, lineHeight: 20 },
  beta: { marginTop: 14, fontSize: 12, lineHeight: 18 },
});
