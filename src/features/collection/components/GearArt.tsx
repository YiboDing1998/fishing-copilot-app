import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import type { GearKind } from '@/services/api/gear';
import { GEAR_ART, GEAR_PAD } from '../data/gear-art';

/** The picture of an item: the same item always gets the same one of its kind. */
export function gearPicture(kind: GearKind, id: string) {
  const list = GEAR_ART[kind];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

/** An item's picture fitted into `width` x `height`, keeping its shape; its shadow and hooks may reach a little past the box. */
export function GearArt({ kind, id, width, height }: { kind: GearKind; id: string; width: number; height: number }) {
  const art = gearPicture(kind, id);
  const s = Math.min(width / art.w, height / art.h);
  return (
    <View style={{ width, height }}>
      <Image
        source={art.source}
        contentFit="fill"
        style={{
          position: 'absolute',
          left: (width - art.w * s) / 2 - GEAR_PAD * s,
          top: (height - art.h * s) / 2 - GEAR_PAD * s,
          width: (art.w + 2 * GEAR_PAD) * s,
          height: (art.h + 2 * GEAR_PAD) * s,
        }}
      />
    </View>
  );
}
