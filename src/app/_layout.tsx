// First on purpose: importing this starts crash reports, so an error while the lines below load is reported too.
import { ErrorBoundary } from '@/services/error-reports';
import '@/i18n';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { LucideProvider } from 'lucide-react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useIsRestoring } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useTranslation } from 'react-i18next';
import { ErrorView } from '@/components/ui/state-views';
import { persistOptions, queryClient } from '@/services/query';
import { useAuthStore } from '@/stores/authStore';
import { Fonts, ThemeProvider, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
// The app is upright; the pond and the garage let go of this lock while they are open (useFreeRotation).
if (Platform.OS !== 'web') void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);

/** `fontsReady`: the app's own fonts are in (or failed, and the phone's font shows instead). */
function RootStack({ fontsReady }: { fontsReady: boolean }) {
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
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [bootError, setBootError] = useState<string | null>(null);
  const [booted, setBooted] = useState(false);

  const runBoot = React.useCallback(
    () =>
      bootstrap()
        .catch((err: Error) => setBootError(err.message))
        .finally(() => setBooted(true)),
    [bootstrap],
  );
  // The splash screen stays up until the session is checked and the fonts are in, whichever takes longer.
  useEffect(() => {
    if (booted && fontsReady) void SplashScreen.hideAsync();
  }, [booted, fontsReady]);
  // The session check waits for the phone's cache to be read back, so an offline launch can open from it.
  const restoring = useIsRestoring();
  useEffect(() => {
    if (!restoring) void runBoot();
  }, [restoring, runBoot]);
  const boot = () => {
    setBootError(null);
    void runBoot();
  };

  if (status === 'loading' || !fontsReady) {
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
          <Stack.Screen dangerouslySingular name="new" />
          <Stack.Screen dangerouslySingular name="following" />
          <Stack.Screen dangerouslySingular name="history" />
          <Stack.Screen dangerouslySingular name="post/[id]" />
          <Stack.Screen dangerouslySingular name="sources" />
          <Stack.Screen dangerouslySingular name="me/cards" />
          {/* The garage and pond pictures are dragged sideways, so the swipe-back gesture is off there: the back button leaves. */}
          <Stack.Screen dangerouslySingular name="me/gear" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen dangerouslySingular name="me/gear-list" />
          <Stack.Screen dangerouslySingular name="me/gear-wall" />
          <Stack.Screen dangerouslySingular name="me/pond" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen dangerouslySingular name="me/posts" />
          <Stack.Screen dangerouslySingular name="me/edit" />
          <Stack.Screen dangerouslySingular name="me/echo" />
          <Stack.Screen dangerouslySingular name="settings/index" />
          <Stack.Screen dangerouslySingular name="settings/account" />
          <Stack.Screen dangerouslySingular name="settings/notifications" />
          <Stack.Screen dangerouslySingular name="settings/appearance" />
          <Stack.Screen dangerouslySingular name="settings/privacy" />
          <Stack.Screen dangerouslySingular name="settings/blocked" />
          <Stack.Screen dangerouslySingular name="settings/permissions" />
          <Stack.Screen dangerouslySingular name="settings/storage" />
          <Stack.Screen dangerouslySingular name="settings/about" />
          <Stack.Screen dangerouslySingular name="settings/legal/[doc]" />
          <Stack.Screen dangerouslySingular name="settings/credits" />
          <Stack.Screen dangerouslySingular name="user/[id]/index" />
          <Stack.Screen dangerouslySingular name="user/[id]/[side]" />
          <Stack.Screen dangerouslySingular name="messages/index" />
          <Stack.Screen dangerouslySingular name="messages/[id]" />
          <Stack.Screen dangerouslySingular name="messages/activity/[kind]" />
          <Stack.Screen dangerouslySingular name="log" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen dangerouslySingular name="fish-id" />
          <Stack.Screen dangerouslySingular name="search" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </NavigationThemeProvider>
  );
}

/** In place of the whole app when a screen fails to draw. The boundary has reported the error by then. */
function CrashScreen({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  // The failure can come before the session check that normally takes the splash screen down.
  useEffect(() => void SplashScreen.hideAsync(), []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
      <ErrorView message={t('common.error')} onRetry={onRetry} />
    </View>
  );
}

export default function RootLayout() {
  // The fonts load beside the cache restore and the session check, not before them (three files of 1.3 MB each: a
  // download in a browser). Only the first screen waits for them.
  const [fontsLoaded, fontsError] = useFonts({
    [Fonts.medium]: require('../../assets/fonts/BaitBox-Medium.ttf'),
    [Fonts.bold]: require('../../assets/fonts/BaitBox-Bold.ttf'),
    [Fonts.black]: require('../../assets/fonts/BaitBox-Black.ttf'),
  });
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
            {/* Every icon is drawn with the same heavy line, to sit with the bold type. */}
            <LucideProvider strokeWidth={2.4}>
              <ErrorBoundary fallback={({ resetError }) => <CrashScreen onRetry={resetError} />}>
                <RootStack fontsReady={fontsLoaded || !!fontsError} />
              </ErrorBoundary>
            </LucideProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}
