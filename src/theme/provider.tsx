import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { prefs } from '@/storage';
import { darkColors, lightColors } from './colors';
import type { ThemeContextValue, ThemeMode } from './types';

// A new key with the bait-box look (2026-12-25): a choice made for the old look says nothing about this one,
// so everyone starts on light, the designed look.
const STORAGE_KEY = 'look-mode';

function readStoredMode(): ThemeMode {
  const stored = prefs.get(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'light';
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: lightColors,
  themeMode: 'light',
  resolvedMode: 'light',
  setThemeMode: () => {},
});

/** Light / dark / follow the system; the choice is kept on the device. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [themeMode, setMode] = useState<ThemeMode>(readStoredMode);
  const setThemeMode = useCallback((mode: ThemeMode) => {
    setMode(mode);
    prefs.set(STORAGE_KEY, mode);
  }, []);
  // The app is designed light first: an unknown system scheme resolves to light.
  const resolvedMode = themeMode === 'system' ? (system === 'dark' ? 'dark' : 'light') : themeMode;
  const value = useMemo(
    () => ({ colors: resolvedMode === 'dark' ? darkColors : lightColors, themeMode, resolvedMode, setThemeMode }),
    [resolvedMode, themeMode, setThemeMode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
