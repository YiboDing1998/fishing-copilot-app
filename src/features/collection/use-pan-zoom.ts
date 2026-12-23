import { useCallback, useEffect, useMemo, useState } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import { cancelAnimation, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDecay, type SharedValue } from 'react-native-reanimated';

type Size = { w: number; h: number };

const MAX_ZOOM = 2.6;
/** A finger that moves less than this is a tap, and goes to what is on the picture. */
const SLOP = 6;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/**
 * Where a picture `size` long may sit on a screen `screen` long: anywhere that leaves no bare screen. When it is the
 * shorter one it stays put: in the middle, or `park` from the start of the screen (less while it is not yet that much
 * shorter, so it does not jump as it shrinks).
 */
function room(screen: number, size: number, park?: number): [number, number] {
  if (size >= screen) return [screen - size, 0];
  const at = park === undefined ? (screen - size) / 2 : Math.min(park, screen - size);
  return [at, at];
}

/** The middle of the fingers on the screen, how many there are, and how far apart two of them are. */
function fingers(e: GestureResponderEvent) {
  const all = e.nativeEvent.touches?.length ? e.nativeEvent.touches : [e.nativeEvent];
  const x = all.reduce((sum, f) => sum + f.pageX, 0) / all.length;
  const y = all.reduce((sum, f) => sum + f.pageY, 0) / all.length;
  const apart = all.length > 1 ? Math.hypot(all[0].pageX - all[1].pageX, all[0].pageY - all[1].pageY) : 0;
  return { x, y, count: all.length, apart };
}

/** The touch handling: the picture's place (`x`, `y`), its `zoom`, and the sizes it must keep to. */
function gesture(
  x: SharedValue<number>,
  y: SharedValue<number>,
  zoom: SharedValue<number>,
  sizes: SharedValue<{ screen: Size; plate: Size; min: number; park: number | undefined }>,
) {
  let last: ReturnType<typeof fingers> | null = null;
  const moved = (e: GestureResponderEvent, g: { dx: number; dy: number }) =>
    (e.nativeEvent.touches?.length ?? 1) > 1 || Math.abs(g.dx) > SLOP || Math.abs(g.dy) > SLOP;
  return PanResponder.create({
    onMoveShouldSetPanResponder: moved,
    onMoveShouldSetPanResponderCapture: moved,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      cancelAnimation(x);
      cancelAnimation(y);
      last = fingers(e);
    },
    onPanResponderMove: (e) => {
      const now = fingers(e);
      const was = last;
      last = now;
      // A finger came or went: start measuring again from here, or the picture would jump.
      if (!was || now.count !== was.count) return;
      const { screen: s, plate: p, min, park } = sizes.get();
      const from = zoom.get();
      const to = now.count > 1 && was.apart > 0 ? clamp((from * now.apart) / was.apart, min, MAX_ZOOM) : from;
      // The picture follows the fingers, and the point between them stays between them while it grows.
      const nx = now.x - ((now.x - (x.get() + now.x - was.x)) * to) / from;
      const ny = now.y - ((now.y - (y.get() + now.y - was.y)) * to) / from;
      zoom.set(to);
      x.set(clamp(nx, ...room(s.w, p.w * to)));
      y.set(clamp(ny, ...room(s.h, p.h * to, park)));
    },
    onPanResponderRelease: (_e, g) => {
      last = null;
      const { screen: s, plate: p } = sizes.get();
      // It glides only along a side that is longer than the screen; a shorter side stays in the middle.
      if (p.w * zoom.get() > s.w) x.set(withDecay({ velocity: g.vx * 1000, clamp: room(s.w, p.w * zoom.get()) }));
      if (p.h * zoom.get() > s.h) y.set(withDecay({ velocity: g.vy * 1000, clamp: room(s.h, p.h * zoom.get()) }));
    },
    onPanResponderTerminate: () => {
      last = null;
    },
  });
}

/**
 * Drag a picture that is larger than the screen, pinch to zoom into it (up to MAX_ZOOM), let go and it glides to a
 * stop. `plate` is the picture's size on the screen at zoom 1, where it covers the screen; it never leaves part of
 * the screen bare, unless `min` is below 1: then it can be pinched that much smaller than the screen, and a side that
 * is shorter than the screen stays in the middle, or `park` from the top when it is the height (the caller fills the
 * rest of the screen). `rest` is where it sits to
 * begin with, as fractions of the room it has to move (0.5 = centred).
 * Put `handlers` and `style` on the picture's view (absolute at 0, 0, transformOrigin "left top"); taps reach its children.
 * `x`, `y` and `zoom` are for a label that follows a point of the picture from outside it (`components/Pinned`). `spot`
 * tells where on the picture (in its size at zoom 1) a point of the screen is, for a tap that must know more than
 * which child it hit.
 */
export function usePanZoom(screen: Size, plate: Size, rest: { x: number; y: number }, min = 1, park?: number) {
  const x = useSharedValue((screen.w - plate.w) * rest.x);
  const y = useSharedValue((screen.h - plate.h) * rest.y);
  const zoom = useSharedValue(1);
  const sizes = useSharedValue({ screen, plate, min, park });

  // A new screen shape (the phone was turned): back to the resting view.
  useEffect(() => {
    sizes.set({ screen, plate, min, park });
    cancelAnimation(x);
    cancelAnimation(y);
    x.set((screen.w - plate.w) * rest.x);
    y.set((screen.h - plate.h) * rest.y);
    zoom.set(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the sizes' numbers decide, not the objects that carry them
  }, [screen.w, screen.h, plate.w, plate.h, rest.x, rest.y, min, park]);

  const responder = useMemo(() => gesture(x, y, zoom, sizes), [x, y, zoom, sizes]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: zoom.get() }] }));
  const spot = useCallback((pageX: number, pageY: number) => ({ x: (pageX - x.get()) / zoom.get(), y: (pageY - y.get()) / zoom.get() }), [x, y, zoom]);
  return { handlers: responder.panHandlers, style, x, y, zoom, spot };
}

/** Whether the picture is pinched smaller than `below` right now, for what is only on the screen then. */
export function useZoomedOut(zoom: SharedValue<number>, below: number) {
  const [out, setOut] = useState(false);
  useAnimatedReaction(
    () => zoom.get() < below,
    (now, was) => {
      if (now !== was) runOnJS(setOut)(now);
    },
    [below],
  );
  return out;
}
