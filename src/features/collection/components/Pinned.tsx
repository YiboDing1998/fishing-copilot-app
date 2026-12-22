import React from 'react';
import { PixelRatio, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { usePanZoom } from '../use-pan-zoom';

const DOTS = PixelRatio.get();
/** Room for the label round its point; it is centred in it. */
const ROOM = { w: 260, h: 60 };

/**
 * A label pinned to a point of a picture that `usePanZoom` drags and zooms (`at` is in the picture's size at zoom 1).
 * It is drawn over the picture, not in it: text inside the zoomed view is one bitmap that the zoom stretches, and it
 * went soft on the phone even when scaled back by 1 / zoom (Jimmy 2026-12-22). Here it follows its point, keeps its
 * own size and lands on whole screen dots. It takes no touches: what it labels in the picture does.
 */
export function Pinned({ view, at, children }: { view: Pick<ReturnType<typeof usePanZoom>, 'x' | 'y' | 'zoom'>; at: { x: number; y: number }; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.round((view.x.get() + at.x * view.zoom.get() - ROOM.w / 2) * DOTS) / DOTS },
      { translateY: Math.round((view.y.get() + at.y * view.zoom.get() - ROOM.h / 2) * DOTS) / DOTS },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.room, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  room: { position: 'absolute', left: 0, top: 0, width: ROOM.w, height: ROOM.h, alignItems: 'center', justifyContent: 'center' },
});
