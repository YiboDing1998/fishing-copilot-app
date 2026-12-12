import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { Card } from '@/services/api/collection';
import { GoldFoil, Rarity } from '@/theme';
import { bi } from '../bi';
import { CARD_FACTS, FISH_PHOTOS, RARITY_NAMES } from '../data/species-art';
import { FamilyGlyph } from './FamilyGlyph';
import { FishSilhouette } from './FishSilhouette';

const LEVELS = 12;

/** Darken a #RRGGBB family color for the card's deep end. */
function shade(hex: string, amount: number) {
  const v = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * amount)));
  return `rgb(${f((v >> 16) & 255)}, ${f((v >> 8) & 255)}, ${f(v & 255)})`;
}

/**
 * A catch card front (63:88): full-bleed art in the family color, real fish cut-out, rarity badge, card number,
 * name, level pips 1-12, and the species' two skills. SSR / UR get a gold frame. Not caught yet: dark, locked.
 */
export function FishCard({ card, width, compact }: { card: Card; width: number; compact?: boolean }) {
  const { t } = useTranslation();
  const s = card.species;
  const height = (width * 88) / 63;
  const u = width / 252; // design unit: the prototype card is 252 wide
  const photo = FISH_PHOTOS[s.code];
  const facts = CARD_FACTS[s.code];
  const gold = s.rarity === 'SSR' || s.rarity === 'UR';
  const locked = !card.owned;
  const base = locked ? '#3a4448' : s.family.color;
  const artW = width * 0.84;
  const artH = photo ? Math.min(artW / photo.aspect, height * 0.3) : 0;
  const level = card.level ?? 0;

  return (
    <View style={[styles.frame, { width, height, borderRadius: 14 * u, padding: gold ? 3 * u : 2 * u }]}>
      {gold ? (
        <LinearGradient colors={GoldFoil} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: locked ? '#4b5559' : 'rgba(255,255,255,0.75)' }]} />
      )}
      <LinearGradient
        colors={[shade(base, 1.15), shade(base, 0.62), shade(base, 0.28)]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={[styles.inner, { borderRadius: 12 * u }]}
      >
        {/* Ghost name behind the fish */}
        <Text numberOfLines={1} style={[styles.ghost, { fontSize: 34 * u, top: 50 * u }]}>
          {s.name.toUpperCase()}
        </Text>
        <View style={[styles.top, { padding: 10 * u }]}>
          <FamilyGlyph family={s.family.code} color={shade(base, 0.8)} size={26 * u} />
          <View style={[styles.rarity, { borderRadius: 6 * u, paddingHorizontal: 6 * u, paddingVertical: 2 * u, backgroundColor: 'rgba(255,255,255,0.92)' }]}>
            <Text style={{ fontSize: 11 * u, fontWeight: '900', fontStyle: 'italic', color: Rarity[s.rarity] }}>{s.rarity}</Text>
            {!compact ? <Text style={{ fontSize: 10 * u, fontWeight: '700', color: '#22303a' }}> {bi(RARITY_NAMES[s.rarity])}</Text> : null}
          </View>
          <View style={styles.flex} />
          <Text style={[styles.no, { fontSize: 14 * u }]}>#{String(s.card_no).padStart(3, '0')}</Text>
        </View>

        <View style={[styles.art, { height: height * 0.36 }]}>
          {photo ? (
            <Image
              source={photo.source}
              style={{ width: artW, height: artH, opacity: locked ? 0.9 : 1 }}
              contentFit="contain"
              tintColor={locked ? '#10181b' : undefined}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <FishSilhouette width={artW * 0.7} color={locked ? 'rgba(10,16,18,0.7)' : 'rgba(255,255,255,0.25)'} />
          )}
          {locked ? (
            <View style={[styles.lock, { width: 34 * u, height: 34 * u, borderRadius: 17 * u }]}>
              <Lock size={16 * u} color="#fff" />
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: 12 * u, gap: 3 * u }}>
          <View style={[styles.tag, { borderRadius: 4 * u, paddingHorizontal: 6 * u, paddingVertical: 1 * u }]}>
            <Text style={{ color: '#fff', fontSize: 9 * u, fontWeight: '800', fontStyle: 'italic' }}>{s.family.name}</Text>
          </View>
          <Text numberOfLines={1} style={{ color: '#fff', fontSize: 26 * u, fontWeight: '900', letterSpacing: -0.5 }}>
            {s.name}
          </Text>
          <View style={styles.levelRow}>
            <Text style={{ color: '#fff', fontSize: 10 * u, fontWeight: '800', fontStyle: 'italic' }}>LV.{level || '–'}</Text>
            <View style={[styles.pips, { gap: 2 * u }]}>
              {Array.from({ length: LEVELS }, (_, i) => (
                <View
                  key={i}
                  style={{ width: 9 * u, height: 4 * u, borderRadius: 2 * u, backgroundColor: i < level ? '#5AA6FF' : 'rgba(255,255,255,0.22)' }}
                />
              ))}
            </View>
          </View>
        </View>

        {!compact ? (
          <View style={[styles.panel, { margin: 10 * u, borderRadius: 8 * u, padding: 8 * u, gap: 6 * u }]}>
            {locked ? (
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 10 * u, fontWeight: '700' }}>{t('cards.lockedHint')}</Text>
            ) : facts ? (
              facts.skills.map((sk, i) => (
                <View key={i}>
                  <Text style={{ color: '#fff', fontSize: 11 * u, fontWeight: '800' }}>{bi(sk.name)}</Text>
                  <Text numberOfLines={2} style={{ color: 'rgba(255,255,255,0.7)', fontSize: 9 * u }}>
                    {bi(sk.text)}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 10 * u }}>{t('cards.noArtYet')}</Text>
            )}
            {facts && !locked ? (
              <View style={styles.factRow}>
                <Fact label={t('cards.time')} value={bi(facts.time)} u={u} />
                <Fact label={t('cards.bait')} value={bi(facts.bait)} u={u} />
                <Fact label={t('cards.water')} value={facts.temp} u={u} />
              </View>
            ) : null}
          </View>
        ) : null}
      </LinearGradient>
    </View>
  );
}

function Fact({ label, value, u }: { label: string; value: string; u: number }) {
  return (
    <View style={styles.flex}>
      <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 8 * u }}>{label}</Text>
      <Text numberOfLines={1} style={{ color: '#fff', fontSize: 9 * u, fontWeight: '700' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  inner: { flex: 1, overflow: 'hidden' },
  ghost: { position: 'absolute', left: 8, right: -40, color: 'rgba(255,255,255,0.09)', fontWeight: '900', fontStyle: 'italic' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rarity: { flexDirection: 'row', alignItems: 'baseline' },
  no: { color: '#fff', fontWeight: '900', fontStyle: 'italic' },
  flex: { flex: 1 },
  art: { alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  tag: { alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.35)' },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pips: { flexDirection: 'row' },
  panel: { backgroundColor: 'rgba(5,12,16,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', marginTop: 'auto' },
  factRow: { flexDirection: 'row', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.15)', paddingTop: 5 },
});
