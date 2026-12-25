import type { ThemeColors } from './types';
import { Block } from './tokens';

/**
 * The "bait box" look (Jimmy, 2026-12-25): a cool grey page, white tiles, near-black ink for text, outlines and the
 * main button, and a few loud colour blocks (Block in tokens.ts). Light is the designed look.
 */
export const lightColors: ThemeColors = {
  background: '#E9EBF0',
  surface: '#FFFFFF',
  surfaceRaised: '#F1F2F6',
  border: '#D3D6DF',
  divider: '#ECEEF2',
  text: Block.ink,
  textSecondary: '#5A5A66',
  muted: '#8B8C99',
  primary: Block.ink,
  onPrimary: '#FFFFFF',
  accent: Block.lime,
  onAccent: Block.ink,
  // Lime on white is unreadable (1.2:1), so accent-coloured text and icons are cobalt here (5.9:1 on white).
  accentText: Block.cobalt,
  accentSoft: '#E2E6FF',
  go: '#1B8A3A',
  ok: '#1B8A3A',
  warn: '#A96400',
  bad: '#D2391C',
  overlay: 'rgba(20, 20, 24, 0.5)',
  statusBarStyle: 'dark',
};

/** Dark: the same blocks on an ink page. The main button turns white, accent text turns lime. */
export const darkColors: ThemeColors = {
  background: '#0E0E11',
  surface: '#1B1B20',
  surfaceRaised: '#27272E',
  border: '#3A3A44',
  divider: '#26262C',
  text: '#F4F4F6',
  textSecondary: '#A9AAB6',
  muted: '#777885',
  primary: '#F4F4F6',
  onPrimary: Block.ink,
  accent: Block.lime,
  onAccent: Block.ink,
  accentText: Block.lime,
  accentSoft: 'rgba(221, 242, 71, 0.16)',
  go: '#A5E65A',
  ok: '#A5E65A',
  warn: '#FFC94A',
  bad: '#FF7B5C',
  overlay: 'rgba(0, 0, 0, 0.6)',
  statusBarStyle: 'light',
};
