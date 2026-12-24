import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { prefs } from '@/storage';
import { darkColors, lightColors } from './colors';
import { Skin, skinColors } from './skin';
import type { ThemeContextValue, ThemeMode } from './types';

const STORAGE_KEY = 'theme-mode';

function readStoredMode(): ThemeMode {
  const stored = prefs.get(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'dark';
}

const ThemeContext = createContext<ThemeContextValue>({
  colors: skinColors,
  themeMode: 'system',
  resolvedMode: 'light',
  setThemeMode: () => {},
});

/** Light / dark / follow the system; the choice is kept on the device. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setMode] = useState<ThemeMode>(readStoredMode);
  const setThemeMode = useCallback((mode: ThemeMode) => {
    setMode(mode);
    prefs.set(STORAGE_KEY, mode);
  }, []);
  // A sample look (skins.ts) is light or dark by itself. The choice above still sets the pages in OwnLook.
  const value = useMemo(
    () => ({ colors: skinColors, themeMode, resolvedMode: Skin.dark ? ('dark' as const) : ('light' as const), setThemeMode }),
    [themeMode, setThemeMode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The fish cards, the pond and the gear wall keep their own dark or light design (Yibo's pages). */
export function OwnLook({ children }: { children: React.ReactNode }) {
  const outer = useContext(ThemeContext);
  const system = useColorScheme();
  const resolvedMode = outer.themeMode === 'system' ? (system === 'light' ? 'light' : 'dark') : outer.themeMode;
  const colors = resolvedMode === 'dark' ? darkColors : lightColors;
  return (
    <ThemeContext.Provider value={{ ...outer, colors, resolvedMode }}>
      <StatusBar style={colors.statusBarStyle} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
