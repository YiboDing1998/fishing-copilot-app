import React, { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { AppText } from '@/components/ui/app-text';
import { useTheme, withAlpha } from '@/theme';

type Point = { time: string; value: number | null };

/** A small line chart over the day with the fishing window shaded. */
export function Sparkline({ label, points, window }: { label: string; points: Point[]; window?: { start: number; end: number } | null }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const height = 64;
  const values = points.map((p) => p.value).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (values.length < 2) return null;
  const times = points.map((p) => Date.parse(p.time));
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * width;
  const y = (v: number) => height - 6 - ((v - lo) / Math.max(1e-6, hi - lo)) * (height - 12);
  let d = '';
  points.forEach((p, i) => {
    if (typeof p.value !== 'number') return;
    d += `${d ? 'L' : 'M'}${x(times[i]).toFixed(1)} ${y(p.value).toFixed(1)}`;
  });
  return (
    <View style={styles.wrap} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.head}>
        <AppText variant="small" tone="secondary">
          {label}
        </AppText>
        <AppText variant="small" tone="secondary">
          {Math.round(lo)}–{Math.round(hi)}
        </AppText>
      </View>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {window ? (
            <Rect x={x(window.start)} y={0} width={Math.max(2, x(window.end) - x(window.start))} height={height} fill={withAlpha(colors.accent, 0.14)} />
          ) : null}
          <Path d={d} stroke={colors.accent} strokeWidth={2} fill="none" strokeLinejoin="round" />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between' },
});
