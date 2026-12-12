import '@/i18n';
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ErrorView } from '@/components/ui/state-views';
import { useAuthStore } from '@/stores/authStore';
import { ThemeProvider, useTheme } from '@/theme';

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
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [bootError, setBootError] = useState<string | null>(null);

  const runBoot = React.useCallback(
    () =>
      bootstrap()
        .catch((err: Error) => setBootError(err.message))
        .finally(() => void SplashScreen.hideAsync()),
    [bootstrap],
  );
  useEffect(() => {
    void runBoot();
  }, [runBoot]);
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
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="spot/[id]" />
          <Stack.Screen name="new" />
          <Stack.Screen name="following" />
          <Stack.Screen name="history" />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="sources" />
          <Stack.Screen name="me/cards" />
          <Stack.Screen name="me/gear" />
          <Stack.Screen name="me/pond" options={{ animation: 'fade' }} />
          <Stack.Screen name="me/posts" />
          <Stack.Screen name="me/edit" />
          <Stack.Screen name="user/[id]/index" />
          <Stack.Screen name="user/[id]/[side]" />
          <Stack.Screen name="messages/index" />
          <Stack.Screen name="messages/[id]" />
          <Stack.Screen name="messages/activity/[kind]" />
          <Stack.Screen name="log" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="fish-id" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <ThemeProvider>
          <RootStack />
        </ThemeProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
