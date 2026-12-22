import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { GearItem } from '@/services/api/gear';
import { GARAGE } from '../data/scenes';
import { WallOnPicture } from './WallOnPicture';

const GAP = 14;
const LABEL = 26;

/**
 * The four gear walls side by side, two to a row: each tile is that wall's close view cut to its pegboard, with the
 * gear on it. They fill the screen under the garage when it is pinched down to a band on an upright phone, where one
 * picture cannot hold both side walls (Jimmy 2026-12-22). A tap opens the wall. `box` is the room they have.
 */
export function WallTiles({ items, box, onOpen }: { items: GearItem[]; box: { top: number; width: number; height: number }; onOpen: (wall: number) => void }) {
  const { t } = useTranslation();
  const w = (box.width - GAP * 3) / 2;
  const first = GARAGE.near.portrait[0];
  const board = first.walls[0]!;
  // a tile has the pegboard's shape, or is flatter where the screen is short
  const h = Math.min((w * (board[2][1] - board[0][1]) * first.h) / ((board[1][0] - board[0][0]) * first.w), (box.height - GAP) / 2 - LABEL);
  return (
    <View style={[styles.grid, { top: box.top, width: box.width, paddingHorizontal: GAP, gap: GAP }]}>
      {GARAGE.near.portrait.map((near, n) => {
        const quad = near.walls[n]!;
        // the close view as large as makes its pegboard cover the tile, the pegboard in the middle
        const s = Math.max(w / ((quad[1][0] - quad[0][0]) * near.w), h / ((quad[2][1] - quad[0][1]) * near.h));
        const picture = {
          x: w / 2 - ((quad[0][0] + quad[1][0]) / 2) * near.w * s,
          y: h / 2 - ((quad[0][1] + quad[2][1]) / 2) * near.h * s,
          w: near.w * s,
          h: near.h * s,
        };
        return (
          <View key={n} style={{ width: w }}>
            <Pressable
              onPress={() => onOpen(n)}
              accessibilityRole="button"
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
            </Pressable>
            <AppText variant="small" style={styles.label} numberOfLines={1}>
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
  tile: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#2a2018' },
  label: { color: 'rgba(255,255,255,0.85)', height: LABEL, paddingTop: 5, paddingLeft: 2 },
});
