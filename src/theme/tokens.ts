// Theme-independent design tokens. Colors live in colors.ts; components read them through useTheme().
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Typography = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -1 },
  h1: { fontSize: 24, fontWeight: '700' as const, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '800' as const, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '500' as const },
  bodyRegular: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '500' as const },
  small: { fontSize: 12, fontWeight: '400' as const },
  kicker: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.6 },
  tiny: { fontSize: 10, fontWeight: '600' as const },
} as const;

export const Radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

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
