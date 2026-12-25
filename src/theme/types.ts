export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedMode = 'light' | 'dark';

export interface ThemeColors {
  /** Page background. */
  background: string;
  /** Tiles, cards and grouped rows. */
  surface: string;
  /** A step away from surface: nested blocks, icon tiles, pressed rows. */
  surfaceRaised: string;
  /** A quiet line: only where a white shape can sit on a white tile. */
  border: string;
  divider: string;
  /** Ink: text, icons and the thick outlines (inputs, tags, floating buttons). */
  text: string;
  textSecondary: string;
  muted: string;
  /** The main button and whatever is switched on (selected chip, own chat bubble). */
  primary: string;
  onPrimary: string;
  /** Lime: highlights, tags, good news. Filled shapes only; for text use accentText. */
  accent: string;
  /** Text and icons on lime. */
  onAccent: string;
  /** Accent used as text or icon on the page or a tile (≥ 4.5:1 in both themes). */
  accentText: string;
  /** A light wash behind accentText. */
  accentSoft: string;
  /** Verdict and status tones, as text. */
  go: string;
  ok: string;
  warn: string;
  bad: string;
  overlay: string;
  statusBarStyle: 'light' | 'dark';
}

export interface ThemeContextValue {
  colors: ThemeColors;
  themeMode: ThemeMode;
  resolvedMode: ResolvedMode;
  setThemeMode: (mode: ThemeMode) => void;
}
