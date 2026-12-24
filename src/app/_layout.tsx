import '@/i18n';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useTranslation } from 'react-i18next';
import { ErrorView } from '@/components/ui/state-views';
import { appRoute, reminderOf } from '@/services/api/echo';
import * as push from '@/services/push';
import { persistOptions, queryClient } from '@/services/query';
import { useAuthStore } from '@/stores/authStore';
import { ThemeProvider, useTheme } from '@/theme';
import { dialog, DialogHost } from '@/components/ui/dialog';

void SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { colors, resolvedMode } = useTheme();
  const { t } = useTranslation();
  // What shows behind sliding screens: the navigator's background and the app's root view. Both default to white,
  // which flashed at the edges on every push and back; they follow the theme instead.
  const navigationTheme = useMemo(() => {
    const base = resolvedMode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, primary: colors.accent },
    };
  }, [resolvedMode, colors]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);
  const status = useAuthStore((s) => s.status);
  const email = useAuthStore((s) => s.user?.email);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [bootError, setBootError] = useState<string | null>(null);

  const runBoot = React.useCallback(
    () =>
      bootstrap()
        .catch((err: Error) => setBootError(err.message))
        .finally(() => void SplashScreen.hideAsync()),
    [bootstrap],
  );
  // The session check waits for the phone's cache to be read back, so an offline launch can open from it.
  const restoring = useIsRestoring();
  useEffect(() => {
    if (!restoring) void runBoot();
  }, [restoring, runBoot]);
  // Notifications: this device follows the account signed in now, and a tapped one opens its plan, or Echo at the card it is about.
  useEffect(() => {
    if (status !== 'signedIn') return;
    push.sync().catch(() => undefined); // the switch in Me shows the real state
    return push.onOpen((link) => {
      const to = appRoute(link);
      if (to) router.push({ pathname: to.pathname as '/spot/[id]', params: { id: to.id } });
      // at: the same card tapped twice is shown twice
      else router.navigate({ pathname: '/', params: { focus: reminderOf(link) ?? '', at: String(Date.now()) } });
    });
    // The account too: a guest who signs in to another account takes this device along.
  }, [status, email]);
  const offerSignIn = useAuthStore((s) => s.offerSignIn);
  useEffect(() => {
    if (status !== 'signedIn' || !offerSignIn) return;
    useAuthStore.setState({ offerSignIn: false });
    dialog(t('guest.hasAccount'), t('guest.hasAccountText'), [
      { text: t('auth.signIn'), onPress: () => router.push({ pathname: '/account', params: { mode: 'signin' } }) },
      { text: t('guest.goOn'), style: 'cancel' },
    ]);
  }, [status, offerSignIn, t]);
  const boot = () => {
    setBootError(null);
    void runBoot();
  };

  if (status === 'loading') {
    // The splash screen stays up while the session is checked; a failed check shows a retry.
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        {bootError ? <ErrorView message={t(bootError, { defaultValue: bootError })} onRetry={boot} /> : null}
      </View>
    );
  }

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={colors.statusBarStyle} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={status === 'signedIn'}>
          {/* dangerouslySingular: a page (route + id) is on the stack once. A second tap while a page is still opening
              brings that page forward instead of stacking a copy (Jimmy, 2026-12-12: double taps opened the collection twice). */}
          <Stack.Screen name="(tabs)" />
          <Stack.Screen dangerouslySingular name="spot/[id]" />
          <Stack.Screen
            dangerouslySingular
            name="new"
            options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
          />
          <Stack.Screen
            dangerouslySingular
            name="following"
            options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
          />
          <Stack.Screen
            dangerouslySingular
            name="history"
            options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
          />
          <Stack.Screen dangerouslySingular name="post/[id]" />
          <Stack.Screen dangerouslySingular name="me/cards" />
          <Stack.Screen dangerouslySingular name="me/gear" />
          <Stack.Screen dangerouslySingular name="me/pond" options={{ animation: 'fade' }} />
          <Stack.Screen dangerouslySingular name="me/posts" />
          <Stack.Screen dangerouslySingular name="me/edit" />
          <Stack.Screen dangerouslySingular name="user/[id]/index" />
          <Stack.Screen dangerouslySingular name="user/[id]/[side]" />
          <Stack.Screen dangerouslySingular name="messages/index" />
          <Stack.Screen dangerouslySingular name="messages/[id]" />
          <Stack.Screen dangerouslySingular name="messages/activity/[kind]" />
          <Stack.Screen dangerouslySingular name="account" />
          <Stack.Screen dangerouslySingular name="log" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen dangerouslySingular name="fish-id" />
          <Stack.Screen dangerouslySingular name="radar" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
      <DialogHost />
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            <RootStack />
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}
