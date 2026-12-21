import React from 'react';
import { SvgXml } from 'react-native-svg';
import type { GearKind } from '@/services/api/gear';
import { GEAR_ART } from '../data/art.generated';

/** Stable art variant for an item: the same item always gets the same drawing. */
function variant(id: string, count: number) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % count;
}

/** An item's drawing taken apart, to draw it into a larger picture: its own width and height, and what is inside its <svg>. */
export function gearArtParts(kind: GearKind, id: string) {
  const list = GEAR_ART[kind];
  const xml = list[variant(id, list.length)];
  const [, w, h] = /^<svg viewBox="0 0 (\d+) (\d+)">/.exec(xml) ?? [];
  return { w: Number(w), h: Number(h), body: xml.slice(xml.indexOf('>') + 1, xml.lastIndexOf('</svg>')) };
}

export function GearArt({ kind, id, width, height }: { kind: GearKind; id: string; width: number; height: number }) {
  const art = gearArtParts(kind, id);
  return <SvgXml xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${art.w} ${art.h}">${art.body}</svg>`} width={width} height={height} />;
}
