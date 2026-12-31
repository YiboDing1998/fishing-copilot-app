import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { GearItem } from '@/services/api/gear';
import { useTheme } from '@/theme';
import { GARAGE } from '../data/scenes';
import { WallOnPicture } from './WallOnPicture';

const GAP = 14;
const LABEL = 26;

/**
 * The four gear walls side by side, two to a row: each tile is that wall's close view cut to exactly its pegboard, with
 * the gear on it. They fill the screen under the garage when it is pinched down to a band on an upright phone, where one
 * picture cannot hold both side walls (Jimmy 2026-12-22). A tile always has the pegboard's shape, so it shows all that
 * hangs on the wall: where the room is short the tiles get narrower, never cut (a cut tile lost the top rod, Jimmy
 * 2026-12-23). A tap picks a wall, shown by a green ring, and a tap on the picked one is passed on as such: the caller
 * opens it (Jimmy 2026-12-23). `box` is the room they have.
 */
export function WallTiles({
  items,
  box,
  picked,
  onPress,
}: {
  items: GearItem[];
  box: { top: number; width: number; height: number };
  picked: number | null;
  onPress: (wall: number) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const first = GARAGE.near.portrait[0];
  const board = first.walls[0]!;
  const shape = ((board[2][1] - board[0][1]) * first.h) / ((board[1][0] - board[0][0]) * first.w);
  // Whole points, and the side padding rounded down: two tiles and the gap must never come out a fraction wider than
  // the row, or the second tile wraps and the four stand in one column.
  const w = Math.floor(Math.min((box.width - GAP * 3) / 2, ((box.height - GAP) / 2 - LABEL) / shape));
  const h = w * shape;
  return (
    <View style={[styles.grid, { top: box.top, width: box.width, paddingHorizontal: Math.floor((box.width - 2 * w - GAP) / 2), gap: GAP }]}>
      {GARAGE.near.portrait.map((near, n) => {
        const quad = near.walls[n]!;
        // the close view at the size that makes its pegboard the tile
        const s = w / ((quad[1][0] - quad[0][0]) * near.w);
        const picture = {
          x: -quad[0][0] * near.w * s,
          y: -quad[0][1] * near.h * s,
          w: near.w * s,
          h: near.h * s,
        };
        return (
          <View key={n} style={{ width: w }}>
            <Pressable
              onPress={() => onPress(n)}
              accessibilityRole="button"
              accessibilityState={{ selected: picked === n }}
              accessibilityLabel={t('gear.wallTitle', { n: n + 1 })}
              style={[styles.tile, { width: w, height: h }]}
            >
              <View pointerEvents="none" aria-hidden>
                <Image
                  source={near.source}
                  style={{ position: 'absolute', left: picture.x, top: picture.y, width: picture.w, height: picture.h }}
                  contentFit="fill"
                />
                <WallOnPicture items={items} wall={n} quad={quad} picture={picture} label="" onPress={() => undefined} />
              </View>
              {picked === n ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ring, { borderColor: colors.accent }]} /> : null}
            </Pressable>
            <AppText variant="small" style={[styles.label, picked === n ? { color: colors.accent } : {}]} numberOfLines={1}>
              {t('gear.wallTitle', { n: n + 1 })}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { position: 'absolute', left: 0, flexDirection: 'row', flexWrap: 'wrap' },
  tile: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#2a2018' },
  ring: { borderRadius: 14, borderWidth: 3.5 },
  label: { color: 'rgba(255,255,255,0.85)', height: LABEL, paddingTop: 5, paddingLeft: 2 },
});
