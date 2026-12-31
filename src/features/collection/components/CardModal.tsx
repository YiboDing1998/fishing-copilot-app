import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Card } from '@/services/api/collection';
import { useMyPosts, useMyProfile } from '@/services/queries';
import { Block, Spacing, withAlpha } from '@/theme';
import { postFor } from '../card-post';
import { CardBack } from './CardBack';
import { FishCard } from './FishCard';

/** One big card over the page: tap to flip to the angler's record, arrows for the previous / next card. */
export function CardModal({
  cards,
  index,
  onIndex,
  onClose,
  banner,
}: {
  cards: Card[];
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
  /** A line above the card (e.g. "New species! +20 XP" right after logging a catch). */
  banner?: string | null;
}) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const [back, setBack] = useState(false);
  // The backs show the angler's own posts (cached; without them the backs show the logged catches instead).
  const posts = useMyPosts().data ?? [];
  const me = useMyProfile().data ?? null;
  const card = index === null ? null : cards[index];
  const leave = (href: Href) => {
    onClose();
    router.push(href);
  };
  const cardWidth = Math.min(340, width - 48);
  const step = (d: number) => {
    if (index === null || !cards.length) return;
    setBack(false);
    onIndex((index + d + cards.length) % cards.length);
  };
  return (
    // An iPhone shows a modal upright unless told otherwise: the card opens the way the pond under it is turned.
    <Modal
      visible={!!card}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={[width > height ? 'landscape' : 'portrait']}
    >
      <View style={styles.backdrop}>
        {banner ? (
          <View style={styles.banner}>
            <AppText variant="caption" style={styles.bannerText}>
              {banner}
            </AppText>
          </View>
        ) : null}
        {card ? (
          <Pressable onPress={() => setBack((b) => !b)} accessibilityRole="button" accessibilityLabel={t('cards.flip')}>
            {back ? <CardBack card={card} width={cardWidth} post={postFor(card, posts)} me={me} onOpen={leave} /> : <FishCard card={card} width={cardWidth} />}
          </Pressable>
        ) : null}
        <View style={styles.tipRow}>
          <RefreshCw size={12} color="rgba(255,255,255,0.6)" strokeWidth={2.4} />
          <AppText variant="small" style={styles.tip}>
            {t('cards.flipHint')}
          </AppText>
        </View>
        <View style={styles.nav}>
          <Pressable onPress={() => step(-1)} style={styles.round} accessibilityLabel={t('cards.prev')}>
            <ChevronLeft color="#fff" size={22} />
          </Pressable>
          <Pressable onPress={onClose} style={[styles.round, styles.close]} accessibilityLabel={t('common.close')}>
            <X color="#fff" size={22} />
          </Pressable>
          <Pressable onPress={() => step(1)} style={styles.round} accessibilityLabel={t('cards.next')}>
            <ChevronRight color="#fff" size={22} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(14,14,17,0.92)', alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  banner: {
    backgroundColor: withAlpha(Block.lime, 0.18),
    borderColor: Block.lime,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bannerText: { color: '#fff' },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tip: { color: 'rgba(255,255,255,0.6)' },
  nav: { flexDirection: 'row', gap: Spacing.lg },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: { backgroundColor: 'rgba(255,255,255,0.16)' },
});
