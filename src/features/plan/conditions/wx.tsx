/**
 * Conditions tab drawing helpers (the web app's wx_draw.js): units, local time at the spot, weather icons, the wind
 * arrow, the moon picture, and the small building blocks every card uses.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowUp } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import type { Candidate, HourlyWeather, JobState, Source } from '@/services/api/plan-types';
import { LinkText } from '../components/bits';
import { num, type Kit } from './wx-logic';
import { Skin, withAlpha, round } from '@/theme';

const lines = Skin.dark
  ? { temp: '#FF9466', wind: '#4FD0C4', press: '#B7A3FF', tide: '#5CCBE8', wave: '#8FA8FF', swell: '#A9B4EE', sun: '#FFC75A', moon: '#AEB6F2' }
  : { temp: '#D9480F', wind: '#0B7A75', press: '#6B4FD8', tide: '#0A7F9C', wave: '#3D63E0', swell: '#8090D8', sun: '#B86E00', moon: '#5A63A8' };

/** One color per measured thing, lighter in a dark look. */
export const WXC = {
  ...lines,
  rain: Skin.blue,
  flow: Skin.blue,
};

/** The cards' own colors (conditions.css .wx-pane). */
export const WXK = { card: Skin.card, line: Skin.line, text: Skin.ink, muted: Skin.grey, soft: Skin.ink, band: withAlpha(Skin.heroBar, 0.3) };

/** What every card gets for one spot. win = the fishing window as epoch ms; ymd / offset = the forecast's local day. */
export type Ctx = {
  spot: Candidate;
  state: JobState;
  hours: HourlyWeather[];
  win: { start: number; end: number } | null;
  ymd: string;
  lat?: number;
  lon?: number;
  kit: Kit;
};

// WMO weather codes (Open-Meteo): https://open-meteo.com/en/docs
type SkyKind = 'sun' | 'moon' | 'partly-sun' | 'partly-moon' | 'cloud' | 'rain' | 'snow' | 'fog' | 'storm' | 'ice' | 'unknown';
const SKY: Record<number, [SkyKind, string]> = {
  0: ['sun', 'clear'],
  1: ['partly-sun', 'mainlyClear'],
  2: ['partly-sun', 'partly'],
  3: ['cloud', 'overcast'],
  45: ['fog', 'fog'],
  48: ['fog', 'rimeFog'],
  51: ['rain', 'drizzleLight'],
  53: ['rain', 'drizzle'],
  55: ['rain', 'drizzleDense'],
  56: ['ice', 'freezingDrizzle'],
  57: ['ice', 'freezingDrizzle'],
  61: ['rain', 'rainSlight'],
  63: ['rain', 'rain'],
  65: ['rain', 'rainHeavy'],
  66: ['ice', 'freezingRain'],
  67: ['ice', 'freezingRain'],
  71: ['snow', 'snowSlight'],
  73: ['snow', 'snow'],
  75: ['snow', 'snowHeavy'],
  77: ['snow', 'snowGrains'],
  80: ['rain', 'showers'],
  81: ['rain', 'showers'],
  82: ['rain', 'showersHeavy'],
  85: ['snow', 'snowShowers'],
  86: ['snow', 'snowShowersHeavy'],
  95: ['storm', 'storm'],
  96: ['storm', 'stormHail'],
  99: ['storm', 'stormHail'],
};

/** Sky picture and label key for an hour; clear and partly clear turn to the moon after sunset. */
export function skyOf(hour: HourlyWeather, sun?: { sunrise?: string; sunset?: string }) {
  let [kind, key] = (num(hour.code) && SKY[hour.code]) || (['unknown', 'unknown'] as [SkyKind, string]);
  const t = Date.parse(hour.time);
  const rise = Date.parse(sun?.sunrise ?? '');
  const set = Date.parse(sun?.sunset ?? '');
  if (Number.isFinite(rise) && Number.isFinite(set) && (t < rise || t >= set)) {
    if (kind === 'sun') kind = 'moon';
    if (kind === 'partly-sun') kind = 'partly-moon';
  }
  return { kind, label: `wx.sky.${key}` };
}

const CLOUD = 'M6 17a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.5-1.5A4.8 4.8 0 0 1 18 17Z';
const CLOUD_LOW = 'M8 20a4 4 0 0 1 0-8 5 5 0 0 1 9.4-.6A4.3 4.3 0 0 1 18 20Z';
const LINE = Skin.grey;
const CLOUDY = Skin.ink;
/** The web app's own line drawings (wx_draw.js icon): each path with its color. */
const ICONS: Record<SkyKind | 'sunrise' | 'sunset', [string, string][]> = {
  sun: [['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5', WXC.sun]],
  moon: [['M20 15.2A8.5 8.5 0 0 1 8.8 4 8.5 8.5 0 1 0 20 15.2Z', WXC.moon]],
  'partly-sun': [
    ['M4 3v2M1 8h2M8 1v2M2 2l1.5 1.5M4 10a4 4 0 0 1 6-5', WXC.sun],
    [CLOUD_LOW, CLOUDY],
  ],
  'partly-moon': [
    ['M10 2a5 5 0 0 1-6 6 5 5 0 0 0 4 4', WXC.moon],
    [CLOUD_LOW, CLOUDY],
  ],
  cloud: [[CLOUD, CLOUDY]],
  rain: [
    [CLOUD, CLOUDY],
    ['M8 20l-1 2M13 20l-1 2M18 20l-1 2', WXC.rain],
  ],
  snow: [
    [CLOUD, CLOUDY],
    ['M8 20v3M6.7 20.7l2.6 1.6M9.3 20.7l-2.6 1.6M17 20v3M15.7 20.7l2.6 1.6M18.3 20.7l-2.6 1.6', Skin.blue],
  ],
  fog: [
    [CLOUD, CLOUDY],
    ['M3 20h18M5 23h14', LINE],
  ],
  storm: [
    [CLOUD, CLOUDY],
    ['M13 17l-3 4h4l-1 3', WXC.sun],
  ],
  ice: [
    [CLOUD, CLOUDY],
    ['M8 20l-1 2M16 20l1 2M12 20v3M11 21.5h2', WXC.rain],
  ],
  sunrise: [['M3 18h18M6 15a6 6 0 0 1 12 0M3 12H1M23 12h-2M4.5 5.5 6 7M18 7l1.5-1.5M12 2v7M9.5 4.5 12 2l2.5 2.5', WXC.sun]],
  sunset: [['M3 18h18M6 15a6 6 0 0 1 12 0M3 12H1M23 12h-2M4.5 5.5 6 7M18 7l1.5-1.5M12 2v7M9.5 6.5 12 9l2.5-2.5', WXC.sun]],
  unknown: [['M8 8a4 4 0 0 1 8 0c0 3-4 3-4 6M12 18v.1', LINE]],
};

export function SkyIcon({ kind, size = 22, thin, label }: { kind: keyof typeof ICONS; size?: number; thin?: boolean; label?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityLabel={label}>
      {ICONS[kind].map(([d, color]) => (
        <Path key={d} d={d} stroke={color} strokeWidth={thin ? 1.2 : 1.5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
}

/** Points where the wind blows to (the compass letters next to it say where it comes from). */
export function WindArrow({ from, size = 12 }: { from?: number; size?: number }) {
  if (!num(from)) return null;
  return (
    <View style={{ transform: [{ rotate: `${(from + 180) % 360}deg` }] }}>
      <ArrowUp size={size} color={WXC.wind} strokeWidth={2.2} />
    </View>
  );
}

/** Moon picture: the lit part drawn from the illuminated fraction; waxing lights the right side (northern sky). */
export function MoonGlyph({ illumination, phase, size = 34 }: { illumination?: number; phase?: string; size?: number }) {
  const r = 10;
  const f = Math.max(0, Math.min(1, (illumination ?? 0) / 100));
  const side = /Waxing|First|New/.test(phase ?? '') ? 1 : 0;
  const k = r * Math.abs(1 - 2 * f);
  const terminator = f > 0.5 ? side : 1 - side;
  return (
    <Svg viewBox="-12 -12 24 24" width={size} height={size}>
      <Circle r={r} fill="#14141A" />
      <Path d={`M0 ${-r} A${r} ${r} 0 0 ${side} 0 ${r} A${k} ${r} 0 0 ${terminator} 0 ${-r}Z`} fill="#E9ECF7" />
    </Svg>
  );
}

/** A conditions card: small muted title, an optional note on the right. */
export function WxCard({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <AppText style={styles.title}>{title}</AppText>
        {note ? <AppText style={[styles.small, styles.note]}>{note}</AppText> : null}
      </View>
      {children}
    </View>
  );
}

export function Stat({ label, value, extra, half, children }: { label: string; value: string; extra?: string; half?: boolean; children?: React.ReactNode }) {
  return (
    <View style={half && styles.half}>
      <AppText style={styles.statLabel}>{label}</AppText>
      <View style={styles.statValue}>
        {children}
        <AppText style={styles.statText}>{value}</AppText>
      </View>
      {extra ? <AppText style={styles.statExtra}>{extra}</AppText> : null}
    </View>
  );
}

const PILL = {
  rising: { backgroundColor: Skin.soft, color: Skin.blue },
  falling: { backgroundColor: Skin.soft, color: Skin.ink },
  steady: { backgroundColor: Skin.soft, color: Skin.ink },
};

/** A big reading with its unit and an optional trend pill (river, tide). */
export function BigReading({ value, unit, pill, trend = 'steady' }: { value: string; unit: string; pill?: string; trend?: keyof typeof PILL }) {
  const { color, backgroundColor } = PILL[trend];
  return (
    <View style={styles.big}>
      <AppText style={styles.bigText}>{value}</AppText>
      <AppText style={styles.bigUnit}>{unit}</AppText>
      {pill ? <AppText style={[styles.pill, { color, backgroundColor }]}>{pill}</AppText> : null}
    </View>
  );
}

/** A segmented switch; small = as wide as its words (.wx-tabs-small), else across the card. */
export function Tabs<K extends string>({ options, value, onPick, small }: { options: [K, string][]; value: K; onPick: (k: K) => void; small?: boolean }) {
  return (
    <View style={[styles.tabs, small && styles.tabsSmall]} accessibilityRole="tablist">
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          onPress={() => onPick(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: key === value }}
          style={[styles.tab, !small && styles.tabWide, key === value && styles.tabOn]}
        >
          <AppText style={[styles.tabText, key === value && { color: Skin.onMain }]} numberOfLines={1}>
            {label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** What to make of the numbers above (.wx-description). */
export function Advice({ children }: { children: string }) {
  return <AppText style={styles.advice}>{children}</AppText>;
}

export function Small({ children }: { children: React.ReactNode }) {
  return <AppText style={styles.small}>{children}</AppText>;
}

export function Sources({ rows }: { rows?: Source[] }) {
  if (!rows?.length) return null;
  return (
    <View style={styles.sources}>
      {rows.map((s) => (
        <LinkText key={s.url} url={s.url} label={s.title} />
      ))}
    </View>
  );
}

export const wxStyles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, columnGap: 26 },
});

const styles = StyleSheet.create({
  card: { backgroundColor: WXK.card, borderRadius: round(24), padding: 16, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 15, lineHeight: 22, fontWeight: '800', color: WXK.text },
  note: { flexShrink: 1, textAlign: 'right' },
  small: { fontSize: 11, lineHeight: 17, color: WXK.muted },
  half: { width: '50%', paddingRight: 8 },
  statLabel: { fontSize: 11, lineHeight: 17, color: WXK.muted, marginBottom: 2 },
  statValue: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: 20, lineHeight: 28, fontWeight: '800', letterSpacing: -0.3, color: WXK.text },
  statExtra: { fontSize: 11, lineHeight: 17, color: Skin.grey, marginTop: 2 },
  big: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, rowGap: 4 },
  bigText: { fontSize: 40, lineHeight: 44, fontWeight: Skin.heavy, letterSpacing: -1, color: WXK.text },
  bigUnit: { fontSize: 13, lineHeight: 20, color: WXK.muted },
  pill: { fontSize: 11, lineHeight: 17, borderRadius: round(11), overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: Skin.page, borderRadius: round(12), padding: 3, gap: 4 },
  tabsSmall: { alignSelf: 'flex-start' },
  tab: { alignItems: 'center', borderRadius: round(10), paddingVertical: 6, paddingHorizontal: 10 },
  tabWide: { flex: 1 },
  tabOn: { backgroundColor: Skin.main },
  tabText: { fontSize: 12, lineHeight: 18, color: WXK.muted },
  advice: { fontSize: 13, lineHeight: 22, color: WXK.soft },
  sources: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 4, marginTop: 2 },
});
