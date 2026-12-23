import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { groupOf, WALL_SIZE, type GearItem, type GearKind } from '@/services/api/gear';
import { dropOnWall, hangOnWall, wallSlots, type Slot } from '../wall-order';
import { GearArt } from './GearArt';

type Props = {
  items: GearItem[];
  /** Kind filter: other kinds are dimmed. */
  filter?: GearKind | 'all';
  selected?: string | null;
  onSelect?: (id: string) => void;
  onAdd?: () => void;
  /** Long-press and drag to rearrange: called with all ids in the new order. Omit for a wall that only shows. */
  onReorder?: (ids: string[]) => void;
  /** True while an item is being dragged (the page holds its scroll still). */
  onDragging?: (dragging: boolean) => void;
  /** Rods row only (the Me page tile). */
  mini?: boolean;
  /** Which of the garage's walls this is (0 = the first); each wall shows the next items of every kind. */
  wall?: number;
};

type Point = { x: number; y: number };

/**
 * One gear wall of the garage: a lit pegboard with rods on hooks, reels and line on pegs, lures, and a wooden shelf for
 * accessories. Shows the first items of each kind that fit; the full list is under the wall. Long-press an item to
 * lift it, drag it onto another slot in its row to swap the two (or onto an empty slot), and the order is saved.
 */
export function GearWallView({ items, filter = 'all', selected, onSelect, onAdd, onReorder, onDragging, mini, wall = 0 }: Props) {
  const [w, setW] = useState(0);
  const [drag, setDrag] = useState<{ id: string; at: Point } | null>(null);
  const height = mini ? 150 : 430;
  const slots = w > 0 ? wallSlots(w, height, mini) : [];
  const hung = hangOnWall(items, slots, wall);
  const lures = hung.filter((h) => h.slot.group === 'lure').length;
  const dragged = drag ? items.find((g) => g.id === drag.id) : undefined;
  const targets = dragged ? slots.filter((s) => s.group === groupOf(dragged.kind)) : [];
  const over = drag ? targets.find((s) => inside(s, drag.at)) : undefined;

  // The drag callbacks stay the same across renders (the items' touch handlers keep them); they read the latest props.
  const live = useRef({ items, slots, wall, onSelect, onReorder, onDragging });
  useEffect(() => {
    live.current = { items, slots, wall, onSelect, onReorder, onDragging };
  });
  const tap = useCallback((id: string) => live.current.onSelect?.(id), []);
  const start = useCallback((id: string, at: Point) => {
    setDrag({ id, at });
    live.current.onDragging?.(true);
  }, []);
  const move = useCallback((id: string, at: Point) => setDrag({ id, at }), []);
  const end = useCallback((id: string, at: Point) => {
    setDrag(null);
    const { items: all, slots: free, wall: page, onReorder: save, onDragging: busy } = live.current;
    busy?.(false);
    const item = all.find((g) => g.id === id);
    const slot = item && free.find((s) => s.group === groupOf(item.kind) && inside(s, at));
    if (!slot || !save) return;
    const ids = dropOnWall(all, id, slot.index, page);
    if (ids.some((x, i) => x !== all[i].id)) save(ids);
  }, []);
  const dragApi = useMemo(() => ({ start, move, end }), [start, move, end]);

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
      {targets.map((s) => (
        <View
          key={`t${s.group}${s.index}`}
          pointerEvents="none"
          style={[styles.target, { left: s.x - 3, top: s.y - 3, width: s.w + 6, height: s.h + 6 }, s === over && styles.targetOver]}
        />
      ))}
      {!mini && !drag && lures < WALL_SIZE.lure && w > 0 ? (
        <Pressable
          onPress={onAdd}
          disabled={!onAdd}
          accessibilityRole="button"
          accessibilityLabel="+"
          style={[styles.slot, { left: w * (0.045 + lures * 0.116), top: 272 }]}
        >
          <View style={styles.plusH} />
          <View style={styles.plusV} />
        </Pressable>
      ) : null}
      {hung.map(({ item, slot }) => (
        <WallItem
          key={item.id}
          item={item}
          slot={slot}
          dim={filter !== 'all' && item.kind !== filter}
          selected={selected === item.id}
          lifted={drag?.id === item.id}
          onTap={onSelect ? tap : undefined}
          drag={onReorder ? dragApi : undefined}
        />
      ))}
      <LinearGradient colors={['#d9a86a', '#a8733c', '#7a4f26']} style={styles.shelf} />
    </View>
  );
}

const inside = (s: Slot, p: Point) => p.x >= s.x - 8 && p.x <= s.x + s.w + 8 && p.y >= s.y - 12 && p.y <= s.y + s.h + 12;

const LONG_PRESS_MS = 280;
const SLOP = 8;

type Drag = { start: (id: string, at: Point) => void; move: (id: string, at: Point) => void; end: (id: string, at: Point) => void };

/** One item on the wall: tap selects it; a long press lifts it and it follows the finger until released. */
function WallItem({
  item,
  slot,
  dim,
  selected,
  lifted,
  onTap,
  drag,
}: {
  item: GearItem;
  slot: Slot;
  dim: boolean;
  selected: boolean;
  lifted: boolean;
  onTap?: (id: string) => void;
  drag?: Drag;
}) {
  const [offset] = useState(() => new Animated.ValueXY());
  const { x, y, w, h } = slot;
  const id = item.id;
  const responder = useMemo(() => wallResponder({ id, center: { x: x + w / 2, y: y + h / 2 }, offset, onTap, drag }), [id, x, y, w, h, onTap, drag, offset]);

  return (
    <Animated.View
      {...responder.panHandlers}
      accessible
      accessibilityRole="button"
      accessibilityLabel={item.name}
      style={[
        styles.item,
        { left: slot.x, top: slot.y, width: slot.w, height: slot.h, opacity: dim && !lifted ? 0.25 : 1 },
        selected && !lifted && styles.selected,
        lifted && styles.lifted,
        { transform: [...offset.getTranslateTransform(), { scale: lifted ? 1.08 : 1 }] },
      ]}
    >
      <GearArt kind={item.kind} id={item.id} width={slot.w} height={slot.h} />
    </Animated.View>
  );
}

/**
 * Touch handling for one wall item: a tap selects it; held still for LONG_PRESS_MS it lifts and follows the finger
 * (drag.start / move / end with the item's center on the wall); moving earlier lets the page scroll instead.
 */
function wallResponder({
  id,
  center,
  offset,
  onTap,
  drag,
}: {
  id: string;
  center: Point;
  offset: Animated.ValueXY;
  onTap?: (id: string) => void;
  drag?: Drag;
}) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let dragging = false;
  let moved = false;
  const at = (dx: number, dy: number) => ({ x: center.x + dx, y: center.y + dy });
  const reset = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    dragging = false;
    offset.setValue({ x: 0, y: 0 });
  };
  return PanResponder.create({
    onStartShouldSetPanResponder: () => !!(onTap || drag),
    onPanResponderGrant: () => {
      moved = false;
      if (!drag) return;
      timer = setTimeout(() => {
        dragging = true;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        drag.start(id, at(0, 0));
      }, LONG_PRESS_MS);
    },
    onPanResponderMove: (_e, g) => {
      if (dragging) {
        offset.setValue({ x: g.dx, y: g.dy });
        drag?.move(id, at(g.dx, g.dy));
      } else if (Math.abs(g.dx) > SLOP || Math.abs(g.dy) > SLOP) {
        moved = true;
        if (timer) clearTimeout(timer);
        timer = null;
      }
    },
    // While lifted the item keeps the finger; before that, a scroll may take it.
    onPanResponderTerminationRequest: () => !dragging,
    onPanResponderRelease: (_e, g) => {
      if (dragging) drag?.end(id, at(g.dx, g.dy));
      else if (!moved) onTap?.(id);
      reset();
    },
    onPanResponderTerminate: () => {
      if (dragging) drag?.end(id, { x: -1, y: -1 });
      reset();
    },
  });
}

const styles = StyleSheet.create({
  // The colours of the pegboards in the garage render (assets/garage/garage.webp).
  wall: { backgroundColor: '#4a3524', borderRadius: 10, overflow: 'hidden', borderWidth: 4, borderColor: '#24170e' },
  light: { position: 'absolute', left: 0, right: 0, top: 0, height: 120 },
  item: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  selected: { backgroundColor: 'rgba(181,234,121,0.18)', borderWidth: 1.5, borderColor: '#B5EA79' },
  lifted: {
    zIndex: 10,
    backgroundColor: 'rgba(181,234,121,0.12)',
    borderWidth: 1.5,
    borderColor: '#B5EA79',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  target: { position: 'absolute', borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.28)' },
  targetOver: { borderStyle: 'solid', borderColor: '#B5EA79', backgroundColor: 'rgba(181,234,121,0.14)' },
  slot: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusH: { position: 'absolute', width: 14, height: 2, backgroundColor: 'rgba(255,255,255,0.45)' },
  plusV: { position: 'absolute', width: 2, height: 14, backgroundColor: 'rgba(255,255,255,0.45)' },
  shelf: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 28 },
});
