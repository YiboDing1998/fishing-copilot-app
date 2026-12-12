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

export function GearArt({ kind, id, width, height }: { kind: GearKind; id: string; width: number; height: number }) {
  const list = GEAR_ART[kind];
  const xml = list[variant(id, list.length)].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  return <SvgXml xml={xml} width={width} height={height} />;
}
