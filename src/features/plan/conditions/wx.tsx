/**
 * Conditions tab drawing helpers (the web app's wx_draw.js): units, local time at the spot, weather icons, the wind
 * arrow, the moon picture, and the small building blocks every card uses.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowUp, CircleHelp, Cloud, CloudFog, CloudHail, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import type { Candidate, HourlyWeather, JobState, Source } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { LinkText } from '../components/bits';
import { num, type Kit } from './wx-logic';

/** One color per measured thing, the same in both themes (as on the web). */
export const WXC = {
  temp: '#F2B866',
  wind: '#3FC2AE',
  press: '#9C8FEA',
  rain: '#5AAEEB',
  flow: '#4FA6F7',
  tide: '#33B9D0',
  wave: '#7298FA',
  swell: '#A8B9F5',
  sun: '#F7C25C',
  moon: '#AEB9F0',
};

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

const ICONS = {
  sun: [Sun, WXC.sun],
  moon: [Moon, WXC.moon],
  'partly-sun': [CloudSun, WXC.sun],
  'partly-moon': [CloudMoon, WXC.moon],
  cloud: [Cloud, null],
  rain: [CloudRain, WXC.rain],
  snow: [CloudSnow, null],
  fog: [CloudFog, null],
  storm: [CloudLightning, WXC.sun],
  ice: [CloudHail, WXC.rain],
  unknown: [CircleHelp, null],
} as const;

export function SkyIcon({ kind, size = 22, label }: { kind: SkyKind; size?: number; label?: string }) {
  const { colors } = useTheme();
  const [Icon, color] = ICONS[kind];
  return <Icon size={size} color={color ?? colors.textSecondary} strokeWidth={1.6} accessibilityLabel={label} />;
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
  const { colors } = useTheme();
  const r = 10;
  const f = Math.max(0, Math.min(1, (illumination ?? 0) / 100));
  const side = /Waxing|First|New/.test(phase ?? '') ? 1 : 0;
  const k = r * Math.abs(1 - 2 * f);
  const terminator = f > 0.5 ? side : 1 - side;
  return (
    <Svg viewBox="-12 -12 24 24" width={size} height={size}>
      <Circle r={r} fill={colors.surfaceRaised} stroke={colors.border} strokeWidth={0.6} />
      <Path d={`M0 ${-r} A${r} ${r} 0 0 ${side} 0 ${r} A${k} ${r} 0 0 ${terminator} 0 ${-r}Z`} fill={WXC.moon} />
    </Svg>
  );
}

/** A conditions card: small muted title, an optional note on the right. */
export function WxCard({ title, note, right, children }: { title: string; note?: string; right?: React.ReactNode; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.head}>
        <AppText variant="caption" tone="secondary">
          {title}
        </AppText>
        {note ? (
          <AppText variant="tiny" tone="secondary" style={styles.note}>
            {note}
          </AppText>
        ) : null}
        {right}
      </View>
      {children}
    </View>
  );
}

export function Stat({ label, value, extra, children }: { label: string; value: string; extra?: string; children?: React.ReactNode }) {
  return (
    <View style={styles.stat}>
      <AppText variant="tiny" tone="secondary">
        {label}
      </AppText>
      <View style={styles.statValue}>
        {children}
        <AppText variant="h3">{value}</AppText>
      </View>
      {extra ? (
        <AppText variant="tiny" tone="secondary">
          {extra}
        </AppText>
      ) : null}
    </View>
  );
}

/** A big reading with its unit and an optional trend pill (river, tide). */
export function BigReading({ value, unit, pill, pillColor }: { value: string; unit: string; pill?: string; pillColor?: string }) {
  return (
    <View style={styles.big}>
      <AppText variant="display">{value}</AppText>
      <AppText variant="caption" tone="secondary" style={styles.bigUnit}>
        {unit}
      </AppText>
      {pill ? <Pill text={pill} color={pillColor ?? WXC.flow} /> : null}
    </View>
  );
}

export function Pill({ text, color }: { text: string; color: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: withAlpha(color, 0.16) }]}>
      <AppText variant="tiny" style={{ color }}>
        {text}
      </AppText>
    </View>
  );
}

export function Tabs<K extends string>({ options, value, onPick }: { options: [K, string][]; value: K; onPick: (k: K) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tabs, { backgroundColor: colors.surfaceRaised }]} accessibilityRole="tablist">
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          onPress={() => onPick(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: key === value }}
          style={[styles.tab, key === value && { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <AppText variant="small" tone={key === value ? 'default' : 'secondary'} numberOfLines={1}>
            {label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

export function Small({ children }: { children: React.ReactNode }) {
  return (
    <AppText variant="small" tone="secondary">
      {children}
    </AppText>
  );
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
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.sm },
});

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radius.xl, padding: Spacing.md, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  note: { flex: 1, textAlign: 'right' },
  stat: { width: '50%', paddingRight: Spacing.sm, gap: 2 },
  statValue: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  big: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, rowGap: 4 },
  bigUnit: { flexShrink: 1 },
  pill: { borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'center' },
  tabs: { flexDirection: 'row', borderRadius: Radius.md, padding: 3, gap: 2 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  sources: { gap: 2 },
});
