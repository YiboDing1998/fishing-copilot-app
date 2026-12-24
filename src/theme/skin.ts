import { reloadAppAsync } from 'expo';
import { prefs } from '@/storage';
import { SKIN_NAMES, SKINS, type SkinLook, type SkinName } from './skins';
import type { ThemeColors } from './types';

const STORAGE_KEY = 'sample-skin';

export const skinName: SkinName = SKIN_NAMES.find((n) => n === prefs.get(STORAGE_KEY)) ?? 'bait';

/**
 * The look of our own pages. It is read once, when the app starts, because the pages' styles are made then: choosing
 * another one starts the app again. That is enough for comparing samples; a look users can choose should come from useTheme.
 */
export const Skin: SkinLook = SKINS[skinName];

export function chooseSkin(name: SkinName): Promise<void> {
  prefs.set(STORAGE_KEY, name);
  return reloadAppAsync('Another look');
}

/** A corner in the chosen look. */
export const round = (radius: number): number => Math.min(radius, Skin.corner ?? radius);

export const skinColors: ThemeColors = {
  background: Skin.page,
  surface: Skin.solid,
  surfaceRaised: Skin.soft,
  border: Skin.line,
  divider: Skin.line,
  text: Skin.ink,
  textSecondary: Skin.grey,
  accent: Skin.main,
  accentText: Skin.ink,
  onAccent: Skin.onMain,
  accentSoft: Skin.sky,
  go: Skin.ink,
  ok: Skin.ink,
  warn: Skin.unsureText,
  bad: Skin.noText,
  muted: Skin.grey,
  userBubble: Skin.bubble,
  overlay: 'rgba(20, 20, 26, 0.5)',
  tabBar: Skin.bar,
  iconTile: Skin.soft,
  warnSoft: Skin.unsureSoft,
  badSoft: Skin.noSoft,
  badText: Skin.noText,
  switchOff: Skin.dark ? '#4A5363' : '#C3C6D1',
  sheet: Skin.page,
  fieldBg: Skin.solid,
  fieldBorder: Skin.line,
  statusBarStyle: Skin.dark ? 'light' : 'dark',
};
