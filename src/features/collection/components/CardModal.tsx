import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Card } from '@/services/api/collection';
import { Spacing } from '@/theme';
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
  const { width } = useWindowDimensions();
  const [back, setBack] = useState(false);
  const card = index === null ? null : cards[index];
  const cardWidth = Math.min(340, width - 48);
  const step = (d: number) => {
    if (index === null || !cards.length) return;
    setBack(false);
    onIndex((index + d + cards.length) % cards.length);
  };
  return (
    <Modal visible={!!card} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {banner ? (
          <View style={styles.banner}>
            <AppText variant="caption" style={{ color: '#fff' }}>
              {banner}
            </AppText>
          </View>
        ) : null}
        {card ? (
          <Pressable onPress={() => setBack((b) => !b)} accessibilityRole="button" accessibilityLabel={t('cards.flip')}>
            {back ? <CardBack card={card} width={cardWidth} /> : <FishCard card={card} width={cardWidth} />}
          </Pressable>
        ) : null}
        <AppText variant="small" style={styles.tip}>
          {t('cards.flip')}
        </AppText>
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
  backdrop: { flex: 1, backgroundColor: 'rgba(3,8,9,0.88)', alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  banner: { backgroundColor: 'rgba(181,234,121,0.18)', borderColor: '#B5EA79', borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  tip: { color: 'rgba(255,255,255,0.65)' },
  nav: { flexDirection: 'row', gap: Spacing.lg },
  round: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  close: { backgroundColor: 'rgba(255,255,255,0.12)' },
});
