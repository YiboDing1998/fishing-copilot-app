import type { TextStyle } from 'react-native';

/**
 * The five looks of the UI designer's pictures (2026-12-24), as samples: only the colors, the weight of big words, the
 * corners and what is behind a page change. Each look must keep `go`, `unsure` and `no` apart: they say whether fishing
 * is allowed, and are not used for anything that could be read that way.
 */
export type SkinLook = {
  dark: boolean;
  page: string;
  /** What covers the page behind an input box at the bottom. */
  dock: string;
  card: string;
  /** As card, for what lies over other things: sheets, menus, the map's cards. Always opaque. */
  solid: string;
  /** A block inside a card. */
  soft: string;
  line: string;
  /** Around Echo's input box and briefing. */
  outline: string;
  /** Text. */
  ink: string;
  grey: string;
  /** Buttons and what is selected, and the text on them. */
  main: string;
  onMain: string;
  /** The microphone, ＋ and publish. */
  press: string;
  onPress: string;
  /** What you wrote to Echo. */
  bubble: string;
  onBubble: string;
  /** Confirmed open; `goHero` is the big answer on top of a plan. */
  go: string;
  onGo: string;
  goHero: string;
  onGoHero: string;
  /** Closed, or dangerous; `noText` is the same as text on a card. */
  no: string;
  onNo: string;
  noSoft: string;
  noText: string;
  /** Not confirmed; always with a question mark or words. */
  unsure: string;
  onUnsure: string;
  unsureSoft: string;
  unsureText: string;
  /** The best time's block and its bar. */
  hero: string;
  onHero: string;
  heroBar: string;
  /** Data and content. */
  blue: string;
  sky: string;
  peri: string;
  pink: string;
  /** The tabs at the bottom. `barFlat`: from edge to edge, with a line over the open tab. */
  bar: string;
  barFlat: boolean;
  barItem: string;
  barText: string;
  barOn: string;
  onBarOn: string;
  /** The weight of the biggest words. */
  heavy: TextStyle['fontWeight'];
  /** The largest corner; none: as each part has it. */
  corner?: number;
  /** Behind every page: a gradient from top to bottom, or the lake. */
  backdrop?: readonly [string, string, string] | 'lake';
  /** Depth lines on the big answer. */
  contours?: boolean;
};

const NO = { no: '#C4152B', onNo: '#FFFFFF', noSoft: '#FBE3E4', noText: '#C4152B' };
const UNSURE = { unsure: '#FFC22E', onUnsure: '#14141A', unsureSoft: '#FFF0CB', unsureText: '#7A4B00' };
const NO_DARK = { no: '#D42A42', onNo: '#FFFFFF', noText: '#FF8A97' };

export const SKINS = {
  /** 晴空蓝 */
  sky: {
    dark: false,
    page: '#DCE9FF',
    dock: '#EAF2FF',
    card: 'rgba(255, 255, 255, 0.88)',
    solid: '#FFFFFF',
    soft: '#E6EFFD',
    line: '#CBDAF2',
    outline: '#CBDAF2',
    ink: '#0B1A3B',
    grey: '#3F4F70',
    main: '#2160E6',
    onMain: '#FFFFFF',
    press: '#2160E6',
    onPress: '#FFFFFF',
    bubble: '#2160E6',
    onBubble: '#FFFFFF',
    go: '#157A3C',
    onGo: '#FFFFFF',
    goHero: '#157A3C',
    onGoHero: '#FFFFFF',
    ...NO,
    ...UNSURE,
    hero: '#12235A',
    onHero: '#FFFFFF',
    heroBar: '#62A8FF',
    blue: '#2160E6',
    sky: '#D3E4FF',
    peri: '#A8C8FF',
    pink: '#E3E8FF',
    bar: '#FFFFFF',
    barFlat: false,
    barItem: 'transparent',
    barText: '#3F4F70',
    barOn: '#2160E6',
    onBarOn: '#FFFFFF',
    heavy: '800',
    backdrop: ['#93C3FC', '#CFE2FF', '#F1F6FF'],
  },
  /** 松林绿 */
  pine: {
    dark: false,
    page: '#F0F4EE',
    dock: '#F0F4EE',
    card: '#FFFFFF',
    solid: '#FFFFFF',
    soft: '#E4ECDF',
    line: '#D3DED0',
    outline: '#D3DED0',
    ink: '#10291E',
    grey: '#4A5F53',
    main: '#153F2E',
    onMain: '#FFFFFF',
    press: '#153F2E',
    onPress: '#D8F0A8',
    bubble: '#D9E7D3',
    onBubble: '#10291E',
    go: '#D8F0A8',
    onGo: '#10291E',
    goHero: '#17513A',
    onGoHero: '#E0F5B4',
    ...NO,
    ...UNSURE,
    hero: '#1F7A52',
    onHero: '#FFFFFF',
    heroBar: '#BFE3CC',
    blue: '#1F7A52',
    sky: '#DCE9D9',
    peri: '#A9D3BA',
    pink: '#EBE6D3',
    bar: '#153F2E',
    barFlat: false,
    barItem: 'transparent',
    barText: '#FFFFFF',
    barOn: '#D8F0A8',
    onBarOn: '#10291E',
    heavy: '700',
    contours: true,
  },
  /** 声呐 */
  sonar: {
    dark: true,
    page: '#070C14',
    dock: '#070C14',
    card: '#0E1621',
    solid: '#121C29',
    soft: '#1A2532',
    line: '#273545',
    outline: '#273545',
    ink: '#F2F5F8',
    grey: '#9FADBC',
    main: '#FFA52E',
    onMain: '#14100A',
    press: '#FFA52E',
    onPress: '#14100A',
    bubble: '#22303F',
    onBubble: '#F2F5F8',
    go: '#3DD6BE',
    onGo: '#04201B',
    goHero: '#3DD6BE',
    onGoHero: '#04201B',
    ...NO_DARK,
    noSoft: '#3A141C',
    // Not the look's own amber, which is for buttons
    unsure: '#F4E55A',
    onUnsure: '#14100A',
    unsureSoft: '#302D12',
    unsureText: '#F4E55A',
    hero: '#0E2A4A',
    onHero: '#FFFFFF',
    heroBar: '#FFA52E',
    blue: '#5DB8FF',
    sky: '#10263D',
    peri: '#31567A',
    pink: '#1F2A3A',
    bar: '#0A111B',
    barFlat: true,
    barItem: 'transparent',
    barText: '#9FADBC',
    barOn: 'transparent',
    onBarOn: '#FFA52E',
    heavy: '700',
    corner: 4,
  },
  /** 湖光玻璃 */
  glass: {
    dark: true,
    page: '#15132A',
    dock: 'rgba(21, 19, 42, 0.9)',
    card: 'rgba(33, 30, 58, 0.78)',
    solid: '#25223F',
    soft: 'rgba(255, 255, 255, 0.13)',
    line: 'rgba(255, 255, 255, 0.24)',
    outline: 'rgba(255, 255, 255, 0.24)',
    ink: '#FFFFFF',
    grey: '#CFCCE0',
    main: '#FFD09A',
    onMain: '#2A1A0A',
    press: '#FFD09A',
    onPress: '#2A1A0A',
    bubble: 'rgba(255, 255, 255, 0.2)',
    onBubble: '#FFFFFF',
    go: '#8FE3B5',
    onGo: '#06301B',
    goHero: '#8FE3B5',
    onGoHero: '#06301B',
    ...NO_DARK,
    noSoft: '#4A1B2A',
    unsure: '#FFC21A',
    onUnsure: '#14141A',
    unsureSoft: '#453819',
    unsureText: '#FFD766',
    hero: 'rgba(33, 30, 58, 0.78)',
    onHero: '#FFFFFF',
    heroBar: '#FFD09A',
    blue: '#9DB8FF',
    sky: 'rgba(60, 66, 120, 0.7)',
    peri: '#5C5A96',
    pink: '#4A3A5E',
    bar: 'rgba(33, 30, 58, 0.94)',
    barFlat: false,
    barItem: 'transparent',
    barText: '#FFFFFF',
    barOn: '#FFD09A',
    onBarOn: '#2A1A0A',
    heavy: '300',
    backdrop: 'lake',
  },
  /** 饵盒 */
  bait: {
    dark: false,
    page: '#EBECF1',
    dock: '#EBECF1',
    card: '#FFFFFF',
    solid: '#FFFFFF',
    soft: '#F1F2F6',
    line: '#DDDFE7',
    outline: '#14141A',
    ink: '#14141A',
    grey: '#5B5D69',
    main: '#14141A',
    onMain: '#FFFFFF',
    press: '#FF5F3C',
    onPress: '#14141A',
    bubble: '#14141A',
    onBubble: '#FFFFFF',
    go: '#DCF344',
    onGo: '#14141A',
    goHero: '#DCF344',
    onGoHero: '#14141A',
    ...NO,
    ...UNSURE,
    hero: '#2E4BFF',
    onHero: '#FFFFFF',
    heroBar: '#A9B7FF',
    blue: '#2E4BFF',
    sky: '#D3E1FF',
    peri: '#A9B7FF',
    pink: '#FFBFD5',
    bar: '#14141A',
    barFlat: false,
    barItem: '#26272F',
    barText: '#FFFFFF',
    barOn: '#FFFFFF',
    onBarOn: '#14141A',
    heavy: '900',
  },
} as const satisfies Record<string, SkinLook>;

export type SkinName = keyof typeof SKINS;
export const SKIN_NAMES = Object.keys(SKINS) as SkinName[];
