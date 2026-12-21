import type { Quad } from './data/scenes';

/**
 * The map from a flat `w` x `h` rectangle onto a four-cornered patch of a picture (top left, top right, bottom right,
 * bottom left): how a wall seen at an angle is drawn, so far things come out smaller. Returns where (x, y) lands.
 */
export function quadMap(w: number, h: number, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: Quad) {
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const k = (dx1 * dy3 - dx3 * dy1) / det;
  return (x: number, y: number): [number, number] => {
    const u = x / w;
    const v = y / h;
    const d = g * u + k * v + 1;
    return [((x1 - x0 + g * x1) * u + (x3 - x0 + k * x3) * v + x0) / d, ((y1 - y0 + g * y1) * u + (y3 - y0 + k * y3) * v + y0) / d];
  };
}

/** Is the point inside the patch? (The patch bulges nowhere inwards: a wall always looks like that.) */
export function inQuad(quad: Quad, x: number, y: number) {
  const side = quad.map(([ax, ay], i) => {
    const [bx, by] = quad[(i + 1) % 4];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  });
  return side.every((s) => s >= 0) || side.every((s) => s <= 0);
}
