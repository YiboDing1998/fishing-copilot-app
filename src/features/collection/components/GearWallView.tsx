import React, { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import type { GearItem, GearKind } from '@/services/api/gear';
import { GearArt } from './GearArt';

type Props = {
  items: GearItem[];
  /** Kind filter: other kinds are dimmed. */
  filter?: GearKind | 'all';
  selected?: string | null;
  onSelect?: (id: string) => void;
  onAdd?: () => void;
  /** Rods row only (the Me page tile). */
  mini?: boolean;
};

/**
 * The gear wall: a lit pegboard with rods on hooks, reels and line on pegs, lures, and a wooden shelf for
 * accessories. Shows the first items of each kind that fit; the full list is under the wall.
 */
export function GearWallView({ items, filter = 'all', selected, onSelect, onAdd, mini }: Props) {
  const [w, setW] = useState(0);
  const of = (kind: GearKind, n: number) => items.filter((g) => g.kind === kind).slice(0, n);
  const rods = of('rod', 3);
  const middle = [...of('reel', 2), ...of('line', 2)];
  const lures = of('lure', 5);
  const acc = of('acc', 4);
  const height = mini ? 150 : 430;

  const item = (g: GearItem, x: number, y: number, iw: number, ih: number) => {
    const dim = filter !== 'all' && g.kind !== filter;
    return (
      <Pressable
        key={g.id}
        onPress={onSelect ? () => onSelect(g.id) : undefined}
        disabled={!onSelect}
        accessibilityRole="button"
        accessibilityLabel={g.name}
        style={[
          styles.item,
          { left: x, top: y, width: iw, height: ih, opacity: dim ? 0.25 : 1 },
          selected === g.id && styles.selected,
        ]}
      >
        <GearArt kind={g.kind} id={g.id} width={iw} height={ih} />
      </Pressable>
    );
  };
  const slot = (x: number, y: number) => (
    <Pressable onPress={onAdd} disabled={!onAdd} accessibilityRole="button" accessibilityLabel="+" style={[styles.slot, { left: x, top: y }]}>
      <View style={styles.plusH} />
      <View style={styles.plusV} />
    </Pressable>
  );

  return (
    <View style={[styles.wall, { height }]} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <Svg style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id="peg" width={18} height={18} patternUnits="userSpaceOnUse">
            <Circle cx={9} cy={9} r={1.6} fill="rgba(0,0,0,0.55)" />
            <Circle cx={9} cy={9.6} r={1.6} fill="rgba(255,255,255,0.05)" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#peg)" />
      </Svg>
      <LinearGradient colors={['rgba(255,255,255,0.13)', 'rgba(255,255,255,0)']} style={styles.light} />
      {w > 0 ? (
        <>
          {rods.map((g, i) => (
            item(g, w * 0.04, 24 + i * 40, w * 0.92, 26)
          ))}
          {!mini ? (
            <>
              {middle.map((g, i) => (
                item(g, w * (0.05 + i * 0.235), 160, w * 0.2, 70)
              ))}
              {lures.map((g, i) => (
                item(g, w * (0.06 + i * 0.13), 256, w * 0.09, 74)
              ))}
              {lures.length < 5 ? slot(w * (0.06 + lures.length * 0.13), 272) : null}
              {acc.map((g, i) => (
                item(g, w * (0.05 + i * 0.235), height - 32 - 72, w * 0.19, 72)
              ))}
            </>
          ) : null}
        </>
      ) : null}
      <LinearGradient colors={['#d9a86a', '#a8733c', '#7a4f26']} style={styles.shelf} />
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { backgroundColor: '#262b33', borderRadius: 18, overflow: 'hidden', borderWidth: 3, borderColor: '#3a404a' },
  light: { position: 'absolute', left: 0, right: 0, top: 0, height: 120 },
  item: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  selected: { backgroundColor: 'rgba(181,234,121,0.18)', borderWidth: 1.5, borderColor: '#B5EA79' },
  slot: { position: 'absolute', width: 40, height: 40, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  plusH: { position: 'absolute', width: 14, height: 2, backgroundColor: 'rgba(255,255,255,0.45)' },
  plusV: { position: 'absolute', width: 2, height: 14, backgroundColor: 'rgba(255,255,255,0.45)' },
  shelf: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 28 },
});
