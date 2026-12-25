// Theme-independent design tokens. Colors live in colors.ts; components read them through useTheme().
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/**
 * The app's own font files (assets/fonts, loaded in src/app/_layout.tsx): Bricolage Grotesque for Latin and digits,
 * Noto Sans SC for Chinese, merged per weight by scripts/build-fonts.py. Each weight is its own family, so set
 * fontFamily and never fontWeight (a weight on top makes Android and the web smear a fake bold).
 */
export const Fonts = {
  /** Running text. */
  medium: 'BaitBox-Medium',
  /** Labels, names, row titles. */
  bold: 'BaitBox-Bold',
  /** Titles and big numbers. */
  black: 'BaitBox-Black',
} as const;

export const Typography = {
  display: { fontFamily: Fonts.black, fontSize: 32, lineHeight: 36, letterSpacing: -1 },
  h1: { fontFamily: Fonts.black, fontSize: 26, lineHeight: 31, letterSpacing: -0.5 },
  h2: { fontFamily: Fonts.black, fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  h3: { fontFamily: Fonts.black, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: Fonts.bold, fontSize: 15 },
  bodyRegular: { fontFamily: Fonts.medium, fontSize: 15 },
  caption: { fontFamily: Fonts.medium, fontSize: 13 },
  small: { fontFamily: Fonts.medium, fontSize: 12 },
  kicker: { fontFamily: Fonts.bold, fontSize: 11, letterSpacing: 1.2 },
  tiny: { fontFamily: Fonts.bold, fontSize: 10.5 },
} as const;

/** Corners are generous: tiles 24, buttons and inputs 18, chips and tool buttons 14 to 16, small tags 10. */
export const Radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 28,
  full: 9999,
} as const;

/**
 * The loud blocks of the look, the same in light and dark. Text on them is Block.ink, except on cobalt (white).
 * Lime = good news and highlights, cobalt = water and the best hours, coral = heat, warnings and the add button,
 * pink and periwinkle = quiet tints for variety.
 */
export const Block = {
  ink: '#141418',
  lime: '#DDF247',
  cobalt: '#2F4BFF',
  coral: '#FF5F3C',
  pink: '#FFC0D6',
  peri: '#A9B8FF',
} as const;

/** The block a status is shown on (verdicts, status tags). Text on it is Block.ink. */
export const ToneBlock = { go: Block.lime, ok: '#BFEBAA', warn: '#FFC94A', bad: Block.coral, muted: '#D3D6DF' } as const;

/** Card rarity tiers: the accent of each tier's badge and frame. Same in both themes (the cards are always dark art). */
export const Rarity = {
  R: '#5AA6FF',
  SR: '#A78BFA',
  SSR: '#F5B942',
  UR: '#FF6B8A',
} as const;
export type RarityTier = keyof typeof Rarity;

/** Gold foil for SSR / UR card frames (light edge → main → shadow). */
export const GoldFoil = ['#F7E6B5', '#D9B96E', '#9C7428'] as const;

/**
 * `#RRGGBB` → rgba() with the given alpha. Only derives transparency from a palette token;
 * non-hex input is returned unchanged so callers need no branch.
 */
export function withAlpha(color: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const value = parseInt(match[1], 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}
