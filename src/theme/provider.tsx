import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { prefs } from '@/storage';
import { darkColors, lightColors } from './colors';
import type { ThemeContextValue, ThemeMode } from './types';

const STORAGE_KEY = 'theme-mode';

function readStoredMode(): ThemeMode {
  const stored = prefs.get(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: darkColors,
  themeMode: 'system',
  resolvedMode: 'dark',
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
  // The app is designed dark first: an unknown system scheme resolves to dark.
  const resolvedMode = themeMode === 'system' ? (system === 'light' ? 'light' : 'dark') : themeMode;
  const value = useMemo(
    () => ({ colors: resolvedMode === 'dark' ? darkColors : lightColors, themeMode, resolvedMode, setThemeMode }),
    [resolvedMode, themeMode, setThemeMode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
