export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedMode = 'light' | 'dark';

export interface ThemeColors {
  /** Page background. */
  background: string;
  /** Cards and grouped rows. */
  surface: string;
  /** A step above surface: inputs, chips, nested blocks. */
  surfaceRaised: string;
  border: string;
  divider: string;
  text: string;
  textSecondary: string;
  /** Brand lime. On dark backgrounds it is text-safe; on light ones use accentText for text. */
  accent: string;
  /** Accent used as text or icon on the page background (≥ 4.5:1 in both themes). */
  accentText: string;
  /** Text and icons on a filled accent button. */
  onAccent: string;
  accentSoft: string;
  /** Verdict and status tones. */
  go: string;
  ok: string;
  warn: string;
  bad: string;
  muted: string;
  /** User chat bubble. */
  userBubble: string;
  overlay: string;
  tabBar: string;
  /** Icon tiles on rows, and their warn / danger versions (the web app's .row-icon). */
  iconTile: string;
  warnSoft: string;
  badSoft: string;
  /** A danger row's title. */
  badText: string;
  /** Sheets and drawers over a page (New plan, Following, Plans). */
  sheet: string;
  /** Text fields (the web app's inputs). */
  fieldBg: string;
  fieldBorder: string;
  /** A switch that is off. */
  switchOff: string;
  statusBarStyle: 'light' | 'dark';
}

export interface ThemeContextValue {
  colors: ThemeColors;
  themeMode: ThemeMode;
  resolvedMode: ResolvedMode;
  setThemeMode: (mode: ThemeMode) => void;
}
