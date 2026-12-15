import type { Post } from '@/services/api/posts';
import type { At } from './radar';

export type RadarMapProps = {
  /** Where the circle is (the last scan's middle). */
  center: At;
  posts: Post[];
  chosen: string | null;
  /** Room the bottom sheet takes, so the circle and a flown-to pin stay in the part of the map that shows. */
  bottom: number;
  onPost: (p: Post) => void;
  /** The map was moved by the angler and has been still for a second: its middle. */
  onSettled: (middle: At) => void;
  /** Where the circle is on the screen now (its middle and radius in points), so the sweep turns over it. */
  onCircle: (c: Circle) => void;
};
export type Circle = { x: number; y: number; r: number };
export type RadarMapHandle = { flyTo: (p: At, zoom: number) => void };
