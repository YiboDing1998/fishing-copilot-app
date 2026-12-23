import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Card } from '@/services/api/collection';
import { SURFACE_FISH, type FishRoute } from '../data/scenes';

/** Where a route lies on the screen (px): the oval's centre and radii, and a caught fish's length there. */
type Oval = { cx: number; cy: number; rx: number; ry: number; length: number };

// Everything in the water runs off one clock that counts LOOP seconds and starts over. Laps, rises and sways per loop
// are whole numbers, so nothing jumps when it does.
const LOOP = 600;
const SHOWN = 0.62; // of each rise-and-sink cycle the swimmer can be seen
const RISE = 0.3; // when in the cycle a fish is nearest the surface and leaves a ring
const TWO_PI = 2 * Math.PI;

/** Where a swimmer is on its oval at clock time `t`; the oval breathes a little so no two laps are the same line. */
function place(t: number, o: Oval, laps: number, start: number) {
  'worklet';
  const a = (t / LOOP) * laps * TWO_PI + start;
  const r = 1 + 0.14 * Math.sin((t / LOOP) * Math.abs(laps) * 3 * TWO_PI + start * 2);
  return { x: o.cx + o.rx * r * Math.cos(a), y: o.cy + o.ry * r * Math.sin(a) };
}

type SwimmerProps = {
  clock: SharedValue<number>;
  oval: Oval;
  /** Any whole number; it spreads the swimmers' speeds, directions and timing apart. */
  n: number;
  /** The swimmer's own size on the water (px), nose toward +x. */
  w: number;
  h: number;
  dim: number;
  /** The ring a rising fish leaves, this wide; none for a school. */
  ring?: number;
  children: React.ReactNode;
};

/**
 * Something that circles an oval under the surface, nose first, rising into view and sinking out of it. It is drawn
 * as it lies on the water, then flattened the way the shore camera flattens the water.
 */
function Swimmer({ clock, oval, n, w, h, dim, ring = 0, children }: SwimmerProps) {
  const laps = (20 + ((n * 5) % 11)) * (n % 2 ? 1 : -1); // a lap takes 20 to 30 s, every other swimmer the other way round
  const rises = 30 + ((n * 7) % 12); // it shows for about 10 s of every 14 to 20
  const start = n * 2.4;

  const body = useAnimatedStyle(() => {
    const t = clock.value;
    const p = place(t, oval, laps, start);
    const q = place(t + 0.2, oval, laps, start);
    const cycle = ((t / LOOP) * rises + n * 0.37) % 1;
    // The heading on the water, not on the screen: the screen shows the water squashed.
    const heading = Math.atan2((q.y - p.y) / SURFACE_FISH.squash, q.x - p.x);
    return {
      opacity: cycle < SHOWN ? Math.min(1, 1.7 * Math.sin((cycle / SHOWN) * Math.PI)) * dim : 0,
      transform: [{ translateX: p.x - w / 2 }, { translateY: p.y - h / 2 }, { scaleY: SURFACE_FISH.squash }, { rotate: `${heading}rad` }],
    };
  });
  const rings = useAnimatedStyle(() => {
    const t = clock.value;
    const turn = (t / LOOP) * rises + n * 0.37;
    const grown = ((turn % 1) - RISE) / 0.3; // 0 to 1 while the ring spreads
    const rose = ((Math.floor(turn) + RISE - n * 0.37) / rises) * LOOP; // the clock time the fish rose this cycle
    const p = place(rose, oval, laps, start);
    return {
      opacity: grown > 0 && grown < 1 ? (1 - grown) * 0.5 * dim : 0,
      transform: [{ translateX: p.x - ring / 2 }, { translateY: p.y - ring / 2 }, { scaleX: 0.25 + 1.5 * grown }, { scaleY: (0.25 + 1.5 * grown) * SURFACE_FISH.squash }],
    };
  });
  return (
    <>
      {ring ? <Animated.View style={[styles.ring, { width: ring, height: ring, borderRadius: ring / 2 }, rings]} /> : null}
      <Animated.View style={[styles.swimmer, { width: w, height: h }, body]}>{children}</Animated.View>
    </>
  );
}

// A school: this many small fish, each this much of a caught fish's length, in a loose teardrop this many small-fish
// lengths long and wide, in ROWS that drift a little against each other.
const SCHOOL = { fish: 18, size: 0.3, long: 6, wide: 2.6, rows: 3 };
/** A number from 0 to 1 that looks random and is the same every time for the same `i`. */
const scatter = (i: number) => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;

function SchoolRow({ clock, row, small, w, h }: { clock: SharedValue<number>; row: number; small: number; w: number; h: number }) {
  // Each row slides a little along and across the school, out of step with the others (a 5 to 7 s sway).
  const sway = useAnimatedStyle(() => {
    const a = (clock.value / LOOP) * (90 + row * 17) * TWO_PI + row * 2.1;
    return { transform: [{ translateX: small * 0.35 * Math.sin(a) }, { translateY: small * 0.22 * Math.cos(a * 2) }] };
  });
  const sw = small / SURFACE_FISH.body;
  const sh = (sw * SURFACE_FISH.schoolH) / SURFACE_FISH.schoolW;
  const fish = [];
  for (let i = row; i < SCHOOL.fish; i += SCHOOL.rows) {
    const along = Math.abs(scatter(i)); // 0 the tail of the school, 1 its head
    const across = (Math.abs(scatter(i + 50)) - 0.5) * (0.35 + 0.65 * Math.sin(along * Math.PI * 0.85 + 0.25)); // fuller in the middle
    fish.push(
      <Image
        key={i}
        source={SURFACE_FISH.school[i % SURFACE_FISH.school.length]}
        style={{ position: 'absolute', left: along * (w - sw), top: h / 2 + across * (h - sh) - sh / 2, width: sw, height: sh }}
        contentFit="fill"
      />,
    );
  }
  return <Animated.View style={[StyleSheet.absoluteFill, sway]}>{fish}</Animated.View>;
}

// More caught fish than this crowd the water; the rest are under water after a dive.
const MOST = 8;

/**
 * The lake's fish seen from the shore, as dark shapes under the surface. Each caught species circles an oval of open
 * water, rises into view and sinks out of it, and leaves a ring on the water where it rose; it is drawn from above as
 * its family's shape (the catalog has no top view per species). A school of small fish crosses each of `schools`,
 * the roomier ovals; the schools are the lake's own (no card), so the water is never empty.
 * `dim` is how well the light lets them be seen.
 */
export function SurfaceFish({ cards, routes, schools, ovalOf, dim }: { cards: Card[]; routes: readonly FishRoute[]; schools: readonly FishRoute[]; ovalOf: (route: FishRoute) => Oval; dim: number }) {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.value = withRepeat(withTiming(LOOP, { duration: LOOP * 1000, easing: Easing.linear }), -1, false);
  }, [clock]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {schools.map((route, s) => {
        const oval = ovalOf(route);
        const small = oval.length * SCHOOL.size;
        const w = small * SCHOOL.long;
        const h = small * SCHOOL.wide;
        return (
          <Swimmer key={`school${s}`} clock={clock} oval={oval} n={s * 4 + 3} w={w} h={h} dim={dim}>
            {Array.from({ length: SCHOOL.rows }, (_, row) => (
              <SchoolRow key={row} clock={clock} row={row + s * SCHOOL.rows} small={small} w={w} h={h} />
            ))}
          </Swimmer>
        );
      })}
      {cards.slice(0, MOST).map((card, n) => {
        const sprite = SURFACE_FISH.sprites[card.species.family.code];
        if (!sprite) return null;
        const oval = ovalOf(routes[n % routes.length]);
        const w = oval.length / SURFACE_FISH.body;
        return (
          <Swimmer key={card.species.code} clock={clock} oval={oval} n={n} w={w} h={(w * SURFACE_FISH.h) / SURFACE_FISH.w} dim={dim} ring={oval.length * 0.9}>
            <Image source={sprite} style={StyleSheet.absoluteFill} contentFit="fill" />
          </Swimmer>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  swimmer: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', left: 0, top: 0, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)' },
});
