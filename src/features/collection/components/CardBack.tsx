import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/i18n';
import type { Card } from '@/services/api/collection';
import { cmToIn } from '../catch-form';
import { BIG_CARD_RATIO } from './FishCard';

/** The back of a card: the angler's own record of this species (best size, count, latest catches). */
export function CardBack({ card, width }: { card: Card; width: number }) {
  const { t } = useTranslation();
  const height = width * BIG_CARD_RATIO; // same size as the big front, so flipping keeps the card's shape
  const u = width / 252;
  const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
  const xpSpan = card.next_level_xp && card.level_start_xp !== null ? card.next_level_xp - card.level_start_xp : null;
  const xpInto = card.xp !== null && card.level_start_xp !== null ? card.xp - card.level_start_xp : 0;
  return (
    <LinearGradient colors={['#18302c', '#0d1a1a']} style={[styles.box, { width, height, borderRadius: 14 * u, padding: 14 * u, gap: 10 * u }]}>
      <Text style={[styles.kicker, { fontSize: 10 * u }]}>{t('cards.myCatch')}</Text>
      <Text style={{ color: '#fff', fontSize: 22 * u, fontWeight: '900' }}>{card.species.name}</Text>
      {!card.owned ? (
        <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 * u }}>{t('cards.lockedHint')}</Text>
      ) : (
        <>
          <View style={[styles.stats, { gap: 8 * u }]}>
            <Stat u={u} label={t('cards.best')} value={card.best_length_cm ? `${cmToIn(card.best_length_cm)}"` : '—'} />
            <Stat u={u} label={t('cards.catches')} value={String(card.catches_count)} />
            <Stat u={u} label={t('cards.first')} value={day(card.first_caught_at)} />
          </View>
          <View style={{ gap: 4 * u }}>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10 * u }}>
              LV.{card.level} · {card.xp} XP{card.next_level_xp ? ` · ${t('cards.nextAt', { xp: card.next_level_xp })}` : ''}
            </Text>
            <View style={[styles.bar, { height: 5 * u, borderRadius: 3 * u }]}>
              <View
                style={{ width: `${xpSpan ? Math.min(100, (xpInto / xpSpan) * 100) : 100}%`, height: '100%', backgroundColor: '#B5EA79', borderRadius: 3 * u }}
              />
            </View>
          </View>
          <Text style={[styles.kicker, { fontSize: 10 * u }]}>{t('cards.latest')}</Text>
          {card.latest.map((c) => (
            <View key={c.id} style={[styles.row, { paddingVertical: 5 * u }]}>
              <Text style={{ color: '#fff', fontSize: 11 * u, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                {day(c.caught_at)}
                {c.water ? ` · ${c.water}` : ''}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11 * u }}>
                {c.length_cm ? `${cmToIn(c.length_cm)}"` : ''}
                {c.xp_awarded ? `  +${c.xp_awarded} XP` : ''}
              </Text>
            </View>
          ))}
        </>
      )}
    </LinearGradient>
  );
}

function Stat({ label, value, u }: { label: string; value: string; u: number }) {
  return (
    <View style={[styles.stat, { borderRadius: 8 * u, padding: 8 * u }]}>
      <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9 * u }}>{label}</Text>
      <Text style={{ color: '#fff', fontSize: 14 * u, fontWeight: '800' }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', overflow: 'hidden' },
  kicker: { color: '#B5EA79', fontWeight: '800', letterSpacing: 1.5 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.07)' },
  bar: { backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  row: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.12)' },
});
