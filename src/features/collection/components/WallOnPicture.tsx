import React, { useMemo } from 'react';
import { Pressable, type GestureResponderEvent } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { GearItem } from '@/services/api/gear';
import type { Quad } from '../data/scenes';
import { quadMap } from '../quad';
import { hangOnWall, wallSlots } from '../wall-order';
import { gearArtParts } from './GearArt';

/** The size the wall's slots are laid out at (the pegboards' shape in the render). */
const WALL = { w: 512, h: 430 };
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * One gear wall on a picture of the garage: what hangs on it, drawn onto the wall's four-cornered patch of the picture
 * so it lies on the wall however the wall is turned, under a button the size of the patch's outer box. `quad` is in
 * fractions of the picture, `picture` is where the picture is in the parent. A press anywhere in the box calls
 * `onPress`: a wall seen at an angle does not fill its box, so the caller decides what a press in a corner means.
 * Each item is drawn as one straight piece, its ends where the wall has them and as thick as the wall makes it at its
 * middle. Left out on purpose: a rod along a side wall should be a little thicker at its near end than at its far end,
 * a point or two at these sizes.
 */
export function WallOnPicture({
  items,
  wall,
  quad,
  picture,
  label,
  onPress,
}: {
  items: GearItem[];
  wall: number;
  quad: Quad;
  picture: { x: number; y: number; w: number; h: number };
  label: string;
  onPress: (e: GestureResponderEvent) => void;
}) {
  const { x, y, w, h } = picture;
  const drawn = useMemo(() => {
    const xs = quad.map((p) => x + p[0] * w);
    const ys = quad.map((p) => y + p[1] * h);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    const width = Math.max(...xs) - left;
    const height = Math.max(...ys) - top;
    const corner = (i: number): [number, number] => [xs[i] - left, ys[i] - top];
    const onto = quadMap(WALL.w, WALL.h, [corner(0), corner(1), corner(2), corner(3)]);
    const pieces = hangOnWall(items, wallSlots(WALL.w, WALL.h), wall).map(({ item, slot }) => {
      const art = gearArtParts(item.kind, item.id);
      // the drawing keeps its shape inside its slot, in the middle of it
      const s = Math.min(slot.w / art.w, slot.h / art.h);
      const x0 = slot.x + (slot.w - art.w * s) / 2;
      const y0 = slot.y + (slot.h - art.h * s) / 2;
      const yc = y0 + (art.h * s) / 2;
      const [lx, ly] = onto(x0, yc);
      const [rx, ry] = onto(x0 + art.w * s, yc);
      const [ux, uy] = onto(x0 + (art.w * s) / 2, y0);
      const [dx, dy] = onto(x0 + (art.w * s) / 2, y0 + art.h * s);
      const across = [(rx - lx) / art.w, (ry - ly) / art.w];
      const down = [(dx - ux) / art.h, (dy - uy) / art.h];
      const m = [across[0], across[1], down[0], down[1], lx - (down[0] * art.h) / 2, ly - (down[1] * art.h) / 2];
      return `<g transform="matrix(${m.map((v) => Math.round(v * 1e4) / 1e4).join(' ')})">${art.body}</g>`;
    });
    return {
      frame: { position: 'absolute' as const, left, top, width, height },
      xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(width)} ${r2(height)}">${pieces.join('')}</svg>`,
    };
  }, [items, wall, quad, x, y, w, h]);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={drawn.frame}>
      <SvgXml xml={drawn.xml} width={drawn.frame.width} height={drawn.frame.height} pointerEvents="none" />
    </Pressable>
  );
}
