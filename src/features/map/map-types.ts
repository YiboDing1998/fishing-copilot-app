import type { Contour, Place } from '@/services/api/map';
import type { Post } from '@/services/api/posts';

export type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
export type BaseMap = 'streets' | 'satellite' | 'night';
export const BASES: BaseMap[] = ['streets', 'satellite', 'night'];
export type LayerKey = 'contours' | 'launches' | 'spots' | 'chart' | 'mine' | 'mycatches' | 'catches';
export const LAYERS: LayerKey[] = ['contours', 'launches', 'spots', 'chart', 'mine', 'mycatches', 'catches'];
export type Layers = Record<LayerKey, boolean>;
export const DEFAULT_LAYERS: Layers = { contours: true, launches: true, spots: true, chart: false, mine: true, mycatches: true, catches: true };

/** Our own colours (as the web app): blue launches, amber spots, gold stars for my spots, coral catches, blue mine. */
export const PIN = { launch: '#1D5F8A', spot: '#D9822B', mine: '#F5B942', catch: '#F06A5B', mycatch: '#4A90E2', contour: '#1F4E79', contourNight: '#9FE3FF' };

export type MySpot = { id: string; conversation_id: string; lat: number; lon: number; title: string; sub: string; summary: string };
export type Pick = { kind: 'post'; post: Post } | { kind: 'spot'; spot: MySpot } | { kind: 'place'; place: Place };

export type CanvasProps = {
  initial: Region;
  base: BaseMap;
  layers: Layers;
  places: Place[];
  contours: Contour[];
  spots: MySpot[];
  posts: Post[];
  mine: Post[];
  onRegion: (r: Region) => void;
  onPick: (p: Pick | null) => void;
};
export type CanvasHandle = { goTo: (lat: number, lon: number, zoomDelta?: number) => void };

export const SEATTLE: Region = { latitude: 47.61, longitude: -122.33, latitudeDelta: 0.5, longitudeDelta: 0.5 };
