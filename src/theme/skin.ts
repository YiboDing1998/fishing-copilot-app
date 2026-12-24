import type { ThemeColors } from './types';

/**
 * "Bait box" (饵盒), the sample look of 2026-12-24: flat color blocks, black type, big corners. Every color of our own
 * pages comes from here, so the whole look is changed in this one file.
 *
 * Lime, red and amber mean one thing only: whether fishing is allowed. They are never decoration.
 */
export const Skin = {
  page: '#EBECF1',
  card: '#FFFFFF',
  /** A block inside a card. */
  soft: '#F1F2F6',
  line: '#DDDFE7',
  ink: '#14141A',
  /** A block inside a black bar. */
  inkSoft: '#26272F',
  onInk: '#FFFFFF',
  grey: '#5B5D69',
  /** Confirmed open. */
  go: '#DCF344',
  /** Closed, or dangerous. White text on it. */
  no: '#C4152B',
  noSoft: '#FBE3E4',
  /** Not confirmed; always with a question mark or words. */
  unsure: '#FFC22E',
  unsureSoft: '#FFF0CB',
  unsureText: '#7A4B00',
  /** Data and content. */
  blue: '#2E4BFF',
  sky: '#D3E1FF',
  peri: '#A9B7FF',
  pink: '#FFBFD5',
  /** Things to press: the microphone, send, publish. */
  press: '#FF5F3C',
} as const;

export const skinColors: ThemeColors = {
  background: Skin.page,
  surface: Skin.card,
  surfaceRaised: Skin.soft,
  border: Skin.line,
  divider: Skin.line,
  text: Skin.ink,
  textSecondary: Skin.grey,
  accent: Skin.ink,
  accentText: Skin.ink,
  onAccent: Skin.onInk,
  accentSoft: Skin.sky,
  go: Skin.ink,
  ok: Skin.ink,
  warn: Skin.unsureText,
  bad: Skin.no,
  muted: '#6B6C76',
  userBubble: Skin.ink,
  overlay: 'rgba(20, 20, 26, 0.5)',
  tabBar: Skin.ink,
  iconTile: Skin.page,
  warnSoft: Skin.unsureSoft,
  badSoft: Skin.noSoft,
  badText: Skin.no,
  switchOff: '#C3C6D1',
  sheet: Skin.page,
  fieldBg: Skin.card,
  fieldBorder: Skin.line,
  statusBarStyle: 'dark',
};
