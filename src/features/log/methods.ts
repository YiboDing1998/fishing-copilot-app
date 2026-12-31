import i18n from '@/i18n';

/**
 * What the fish was caught on (the web app's posts_methods.js). Stored on the post as "<kind>:<English name>",
 * e.g. "lure:Squid jig", so the research reads it as is and the page shows it in the user's language.
 */
export type MethodKind = 'lure' | 'bait' | 'fly';
export const METHODS: { kind: MethodKind; zh: string; en: string; items: [string, string][] }[] = [
  {
    kind: 'lure',
    zh: '路亚',
    en: 'Lure',
    items: [
      ['Spoon', '勺子'],
      ['Spinner', '旋转亮片'],
      ['Jig', '铅头钩 / Jig'],
      ['Soft plastic', '软饵'],
      ['Crankbait', '硬饵'],
      ['Jerkbait', '米诺'],
      ['Topwater', '水面系'],
      ['Swimbait', '仿生鱼'],
      ['Squid jig', '木虾'],
      ['Spinnerbait', '复合亮片'],
    ],
  },
  {
    kind: 'bait',
    zh: '饵料',
    en: 'Bait',
    items: [
      ['Roe / eggs', '鱼卵'],
      ['Shrimp', '虾'],
      ['Worms', '蚯蚓'],
      ['Live bait', '活饵'],
      ['Cut bait', '切块鱼'],
      ['Dough bait', '面饵 / PowerBait'],
      ['Squid strips', '鱿鱼条'],
    ],
  },
  {
    kind: 'fly',
    zh: '飞钓',
    en: 'Fly',
    items: [
      ['Swung fly', '摆蝇'],
      ['Dry fly', '干蝇'],
      ['Nymph', '若虫'],
      ['Streamer', '飘带'],
    ],
  },
];

// A rig's words → a method; the first match wins, so the specific come before the general.
const WORDS: [RegExp, string][] = [
  // "Live ..." before the lures: a "live minnow" is not the minnow lure. A bare "shiner" stays after them: it is
  // also a lure's colour ("crankbait, sexy shiner").
  [/live (bait|minnow|herring)/i, 'bait:Live bait'],
  // Short words as whole words: "egi" is inside "begin" and "region", "roe" inside "Monroe".
  [/squid jig|\begi\b/i, 'lure:Squid jig'],
  [/spinnerbait/i, 'lure:Spinnerbait'],
  [/spoon/i, 'lure:Spoon'],
  [/spinner/i, 'lure:Spinner'],
  [/crank/i, 'lure:Crankbait'],
  [/jerkbait|minnow/i, 'lure:Jerkbait'],
  [/topwater|popper|frog/i, 'lure:Topwater'],
  [/swimbait/i, 'lure:Swimbait'],
  [/plastic|texas|wacky|drop.?shot|ned rig|senko|grub|creature/i, 'lure:Soft plastic'],
  [/nymph/i, 'fly:Nymph'],
  [/dry fly/i, 'fly:Dry fly'],
  [/streamer/i, 'fly:Streamer'],
  [/swung|swing|spey|intruder|\bfly\b/i, 'fly:Swung fly'],
  [/\broe\b|eggs?\b|cured|corky|yarn/i, 'bait:Roe / eggs'],
  [/shrimp|prawn/i, 'bait:Shrimp'],
  [/worm|nightcrawler/i, 'bait:Worms'],
  [/shiner/i, 'bait:Live bait'],
  [/cut bait|ballyhoo|herring|anchov|sardine|mackerel/i, 'bait:Cut bait'],
  [/powerbait|dough/i, 'bait:Dough bait'],
  [/squid strip/i, 'bait:Squid strips'],
  [/jig|leadhead/i, 'lure:Jig'],
];

/** A first pick from a plan's rig text, e.g. "Slip float with PowerBait" → "bait:Dough bait". */
export function guessMethod(rig: string | null | undefined): string {
  return WORDS.find(([re]) => re.test(rig ?? ''))?.[1] ?? '';
}

/** "lure:Squid jig" → "路亚 · 木虾" / "Lure · Squid jig"; anything unknown is shown as written. */
export function methodLabel(method: string | null | undefined): string {
  if (!method) return '';
  const [kind, name] = method.split(':');
  const k = METHODS.find((m) => m.kind === kind);
  if (!k) return method;
  const zh = i18n.language === 'zh';
  const item = k.items.find(([en]) => en === name);
  return [zh ? k.zh : k.en, name ? (item ? (zh ? item[1] : item[0]) : name) : ''].filter(Boolean).join(' · ');
}
