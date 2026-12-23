import type { ThemeColors } from './types';

/** Brand lime of the existing web app; the whole palette is built around it. */
const LIME = '#B5EA79';

/**
 * Dark: near-black page, neutral grey cards. Green is only for what can be pressed or is switched on, and for good
 * states (Jimmy, 2026-12-23: the green page was too much).
 */
export const darkColors: ThemeColors = {
  background: '#0C0C0D',
  surface: '#17171A',
  surfaceRaised: '#212124',
  border: '#343438',
  divider: '#28282B',
  text: '#F2F2F3',
  textSecondary: '#A3A3A9',
  accent: LIME,
  accentText: LIME,
  onAccent: '#182515',
  accentSoft: 'rgba(181, 234, 121, 0.14)',
  go: '#8FD86A',
  ok: '#78BC75',
  warn: '#F2B84B',
  bad: '#FF8A7A',
  muted: '#7F7F86',
  userBubble: '#2B2B2F',
  overlay: 'rgba(0, 0, 0, 0.55)',
  tabBar: 'rgba(18, 18, 20, 0.96)',
  statusBarStyle: 'light',
};

/**
 * Light: near-white page, white cards, neutral greys, the same green for buttons. Lime on white is only ~1.4:1,
 * so text-level accent uses a deep moss green (accentText, 6.9:1 on white).
 */
export const lightColors: ThemeColors = {
  background: '#FAFAFA',
  surface: '#FFFFFF',
  surfaceRaised: '#F0F0F1',
  border: '#DFDFE2',
  divider: '#EAEAEC',
  text: '#161618',
  textSecondary: '#636368',
  accent: '#9AD65A',
  accentText: '#2F6B1F',
  onAccent: '#142410',
  accentSoft: 'rgba(110, 170, 60, 0.14)',
  go: '#2F8A3A',
  ok: '#3C8C4A',
  warn: '#A86A00',
  bad: '#C8402E',
  muted: '#85858B',
  userBubble: '#EBEBED',
  overlay: 'rgba(12, 12, 14, 0.45)',
  tabBar: 'rgba(255, 255, 255, 0.97)',
  statusBarStyle: 'dark',
};
