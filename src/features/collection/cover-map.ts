import type { Box } from './data/scenes';

/** Where a point of a plate (as fractions) lands on screen with contentFit "cover". */
export function coverMap(sw: number, sh: number, plate: { w: number; h: number }) {
  const scale = Math.max(sw / plate.w, sh / plate.h);
  const ox = (sw - plate.w * scale) / 2;
  const oy = (sh - plate.h * scale) / 2;
  return ([x0, y0, x1, y1]: Box) => ({ x: ox + x0 * plate.w * scale, y: oy + y0 * plate.h * scale, w: (x1 - x0) * plate.w * scale, h: (y1 - y0) * plate.h * scale });
}
