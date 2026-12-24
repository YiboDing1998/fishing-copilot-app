import React, { useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Line, Path, Rect, Circle, Text as SvgText } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import { Skin, withAlpha } from '@/theme';
import { WXK } from './wx';
import { fmt, num, type Kit } from './wx-logic';

export type Series = { rows: { time: string; value: number | null | undefined }[]; label: string; color: string; dashed?: boolean };
type Props = {
  series: Series[];
  kit: Kit;
  unit: string;
  digits?: number;
  window?: { start: number; end: number } | null;
  observed?: boolean;
  height?: number;
  marks?: { time: string; label: string }[];
  days?: boolean;
};

/**
 * Smooth chart over a day (or a week): one or two series, the fishing window shaded, and the reading at the touched
 * hour on top. Opens on the window start when there is one, otherwise on the latest reading.
 */
export function WxChart({ series, kit, unit, digits = 0, window, observed = false, height = 140, marks = [], days = false }: Props) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);
  const sets = series
    .map((s) => ({
      ...s,
      data: s.rows
        .map((r) => ({ x: Date.parse(r.time), v: r.value }))
        .filter((p): p is { x: number; v: number } => Number.isFinite(p.x) && num(p.v))
        .sort((a, b) => a.x - b.x),
    }))
    .filter((s) => s.data.length > 1);
  const main = sets[0];
  if (!main)
    return (
      <AppText variant="small" tone="secondary">
        {t('wx.notEnough')}
      </AppText>
    );

  const l = 6;
  const r = 40;
  const top = 10;
  const b = 22;
  const all = sets.flatMap((s) => s.data.map((p) => p.v));
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const pad = (hi - lo || Math.abs(hi) * 0.05 || 1) * 0.2;
  const minX = Math.min(...sets.map((s) => s.data[0].x));
  const maxX = Math.max(...sets.map((s) => s.data[s.data.length - 1].x));
  const x = (v: number) => l + ((v - minX) / (maxX - minX || 1)) * (width - l - r);
  const y = (v: number) => top + ((hi + pad - v) / (hi - lo + 2 * pad)) * (height - top - b);
  const nearest = (at: number) => main.data.reduce((best, q) => (Math.abs(q.x - at) < Math.abs(best.x - at) ? q : best), main.data[0]);
  const start = window?.start;
  const point = touched !== null ? nearest(touched) : num(start) ? nearest(start) : main.data[main.data.length - 1];
  const others = sets
    .slice(1)
    .map((s) => {
      const q = s.data.find((d) => d.x === point.x);
      return q ? ` · ${s.label} ${fmt(q.v, digits)}` : '';
    })
    .join('');
  const when = days ? kit.time(point.x, { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : kit.time(point.x);
  const curve = (d: { x: number; v: number }[]) =>
    d
      .map((p, i) => {
        if (!i) return `M${x(p.x)},${y(p.v)}`;
        const q = d[i - 1];
        const mx = (x(q.x) + x(p.x)) / 2; // horizontal tangents: smooth, never overshoots a reading
        return `C${mx},${y(q.v)} ${mx},${y(p.v)} ${x(p.x)},${y(p.v)}`;
      })
      .join(' ');
  const inspect = (e: GestureResponderEvent) => setTouched(minX + ((e.nativeEvent.locationX - l) / (width - l - r)) * (maxX - minX));
  const ticks = width < 340 ? 4 : 6;
  const axis = { fill: Skin.grey, fontSize: 10 };

  return (
    <View style={styles.block}>
      <View style={styles.read}>
        <AppText style={styles.readValue}>{fmt(point.v, digits)}</AppText>
        <AppText style={styles.readUnit} numberOfLines={1}>
          {unit}
          {others}
        </AppText>
        <AppText style={styles.when}>
          {when} · {observed ? t('wx.observed') : t('wx.forecast')}
        </AppText>
      </View>
      <View
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={inspect}
        onResponderMove={inspect}
      >
        {width > 100 ? (
          <Svg width={width} height={height}>
            {window && Math.min(maxX, window.end) > Math.max(minX, window.start) ? (
              <Rect
                x={x(Math.max(minX, window.start))}
                y={top}
                width={x(Math.min(maxX, window.end)) - x(Math.max(minX, window.start))}
                height={height - top - b}
                rx={4}
                fill={WXK.band}
              />
            ) : null}
            {[lo, (lo + hi) / 2, hi].map((v, i) => (
              <React.Fragment key={i}>
                <Line x1={l} x2={width - r} y1={y(v)} y2={y(v)} stroke={Skin.line} strokeWidth={1} />
                <SvgText x={width - r + 6} y={y(v) + 4} {...axis}>
                  {fmt(v, digits)}
                </SvgText>
              </React.Fragment>
            ))}
            {Array.from({ length: ticks }, (_, i) => {
              const v = minX + ((maxX - minX) * i) / (ticks - 1);
              return (
                <SvgText key={i} x={x(v)} y={height - 5} textAnchor={i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle'} {...axis}>
                  {days ? kit.time(v, { month: 'numeric', day: 'numeric' }) : kit.time(v, { hour: 'numeric' })}
                </SvgText>
              );
            })}
            {marks.map((m, i) => {
              const at = Date.parse(m.time);
              if (!(at >= minX && at <= maxX)) return null;
              return (
                <React.Fragment key={i}>
                  <Line x1={x(at)} x2={x(at)} y1={top} y2={height - b} stroke={Skin.grey} strokeDasharray="2 3" />
                  <SvgText x={x(at)} y={top + 9} textAnchor="middle" fill={Skin.grey} fontSize={10}>
                    {m.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
            {!main.dashed ? (
              <Path
                d={`${curve(main.data)} L${x(main.data[main.data.length - 1].x)},${height - b} L${x(main.data[0].x)},${height - b}Z`}
                fill={withAlpha(main.color, 0.13)}
              />
            ) : null}
            {sets
              .slice()
              .reverse()
              .map((s) => (
                <Path
                  key={s.label}
                  d={curve(s.data)}
                  stroke={s.color}
                  strokeWidth={s.dashed ? 1.5 : 2.4}
                  strokeOpacity={s.dashed ? 0.75 : 1}
                  strokeDasharray={s.dashed ? '3 4' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}
            <Line x1={x(point.x)} x2={x(point.x)} y1={top} y2={height - b} stroke={Skin.grey} strokeDasharray="2 3" />
            <Circle cx={x(point.x)} cy={y(point.v)} r={4.5} fill={main.color} stroke={WXK.card} strokeWidth={2} />
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4 },
  read: { flexDirection: 'row', alignItems: 'baseline', gap: 5, minHeight: 30 },
  readValue: { fontSize: 22, lineHeight: 30, fontWeight: '500', letterSpacing: -0.4, color: WXK.text },
  readUnit: { flex: 1, fontSize: 12, lineHeight: 18, color: Skin.ink },
  when: { fontSize: 11, lineHeight: 17, color: WXK.muted },
});
