import type { ThemeColors } from './types';

/** Brand lime of the existing web app; the whole palette is built around it. */
const LIME = '#B5EA79';

/**
 * Dark is the app's home look (the web app is dark only): deep green-black page,
 * green-grey cards, lime accent.
 */
export const darkColors: ThemeColors = {
  background: '#0B1314',
  surface: '#111E1E',
  surfaceRaised: '#172625',
  border: '#243A34',
  divider: '#20322F',
  text: '#E7EEEA',
  textSecondary: '#97AAA4',
  accent: LIME,
  accentText: LIME,
  onAccent: '#182515',
  accentSoft: 'rgba(181, 234, 121, 0.14)',
  go: '#8FD86A',
  ok: '#78BC75',
  warn: '#F2B84B',
  bad: '#FF8A7A',
  muted: '#6F857F',
  userBubble: '#253A31',
  overlay: 'rgba(0, 0, 0, 0.55)',
  tabBar: 'rgba(15, 25, 22, 0.95)',
  iconTile: '#1C302A',
  warnSoft: '#2E2717',
  badSoft: '#33201D',
  badText: '#FFB4A5',
  switchOff: '#33463F',
  sheet: '#0F1918',
  fieldBg: '#1A2A29',
  fieldBorder: '#304642',
  statusBarStyle: 'light',
};

/**
 * Light: paper-white page with the same green family. Lime on white is only ~1.4:1,
 * so text-level accent uses a deep moss green (accentText, 6.9:1 on white).
 */
export const lightColors: ThemeColors = {
  background: '#F4F7F3',
  surface: '#FFFFFF',
  surfaceRaised: '#EAF0E8',
  border: '#D3DED4',
  divider: '#E3EAE2',
  text: '#13201B',
  textSecondary: '#566B63',
  accent: '#9AD65A',
  accentText: '#2F6B1F',
  onAccent: '#142410',
  accentSoft: 'rgba(110, 170, 60, 0.14)',
  go: '#2F8A3A',
  ok: '#3C8C4A',
  warn: '#A86A00',
  bad: '#C8402E',
  muted: '#7D8F88',
  userBubble: '#DCEBD6',
  overlay: 'rgba(10, 20, 15, 0.45)',
  tabBar: 'rgba(255, 255, 255, 0.97)',
  iconTile: '#E3EEDD',
  warnSoft: '#F6ECD6',
  badSoft: '#F8E1DC',
  badText: '#B3382A',
  switchOff: '#C9D5CB',
  sheet: '#FFFFFF',
  fieldBg: '#F4F7F3',
  fieldBorder: '#C9D5CB',
  statusBarStyle: 'dark',
};
