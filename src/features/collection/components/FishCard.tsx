import React, { memo, useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Lock } from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgGradient,
  Mask,
  Pattern,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  SvgXml,
  Text as SvgText,
} from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { currentLanguage } from '@/i18n';
import type { Card } from '@/services/api/collection';
import type { RarityTier } from '@/theme';
import { bi } from '../bi';
import { CARD_FACTS, CATALOG_NAMES, FISH_PHOTOS, RARITY_NAMES } from '../data/species-art';
import { FAMILY_GLYPHS } from '../data/art.generated';
import { FishSilhouette } from './FishSilhouette';

const LEVELS = 12;

/** The big card is taller than the grid's 63:88: the prototype's big card grows to fit its panel (348 x 552). */
export const BIG_CARD_RATIO = 1.585;

type Look = {
  /** Metal frame colors (145deg) and its width in % of the card width. */
  frame: string[];
  frameW: number;
  /** Outer glow color around the card. */
  glow: string;
  /** The face's radial background: each stop is the family color mixed with [color, share of the family color]. */
  bg: [string, number][];
  /** Holo foil band (color-dodge) and its strength; null = no foil. Sparkle twinkle period in ms (0 = none). */
  holo: { colors: string[]; at: number[]; opacity: number } | null;
  sparkle: number;
  chip: string[];
  /** Name fill: null = plain white; vertical = top-to-bottom gradient. */
  name: { colors: string[]; at: number[]; vertical?: boolean } | null;
  pip: [string, string];
  ring: string;
  ghost: string;
};

const RAINBOW = {
  colors: ['transparent', 'rgba(255,80,200,0.55)', 'rgba(80,200,255,0.55)', 'rgba(120,255,170,0.5)', 'rgba(255,230,90,0.5)', 'rgba(190,120,255,0.55)', 'transparent'],
  at: [0.15, 0.28, 0.4, 0.52, 0.64, 0.76, 0.88],
};
const NAVY: [string, number][] = [
  ['#1b4f8f', 0.7],
  ['#0a1f3d', 0.3],
  ['#050d1c', 0],
];

/**
 * How each rarity looks (the prototype's card v2, app.tpl.html .v2-*): R plain silver; SR violet face, holo foil,
 * sparkles and a gradient name; SSR gold face, gold foil and a gold name; UR prism frame and name, strongest foil.
 */
const LOOK: Record<RarityTier, Look> = {
  R: {
    frame: ['#f4f7fb', '#8e9bb0', '#ffffff', '#7c889c', '#e8edf4'],
    frameW: 1,
    glow: '#000a1e',
    bg: NAVY,
    holo: null,
    sparkle: 0,
    chip: ['rgba(255,255,255,0.92)', 'rgba(255,255,255,0.92)'],
    name: null,
    pip: ['#9fe7ff', '#5aa6ff'],
    ring: 'rgba(255,255,255,0.9)',
    ghost: 'rgba(255,255,255,0.13)',
  },
  SR: {
    frame: ['#ffb8ec', '#a98bff', '#8fd8ff', '#b9ffd6', '#c7a8ff'],
    frameW: 1.3,
    glow: '#8c6eff',
    bg: [
      ['#5b4dff', 0.4],
      ['#1e1a5e', 0.25],
      ['#07081f', 0],
    ],
    holo: { ...RAINBOW, opacity: 0.26 },
    sparkle: 2600,
    chip: ['#e5dcff', '#b9a4ff'],
    name: { colors: ['#ffffff', '#ffffff', '#c8b8ff', '#8fe0ff'], at: [0, 0.3, 0.6, 1] },
    pip: ['#d7c8ff', '#8f6bff'],
    ring: 'rgba(255,255,255,0.9)',
    ghost: 'rgba(190,170,255,0.32)',
  },
  SSR: {
    frame: ['#fff3c8', '#c9962f', '#fff7d6', '#a87a22', '#f7e6b5'],
    frameW: 1.5,
    glow: '#ffbe46',
    bg: [
      ['#c98a1c', 0.35],
      ['#3b2608', 0.25],
      ['#120a02', 0],
    ],
    holo: {
      colors: ['transparent', 'rgba(255,230,150,0.7)', 'rgba(255,180,60,0.5)', 'rgba(255,250,210,0.7)', 'transparent'],
      at: [0.2, 0.35, 0.45, 0.55, 0.7],
      opacity: 0.32,
    },
    sparkle: 2600,
    chip: ['#fff3c8', '#f2c25a'],
    name: { colors: ['#fff6d6', '#f2c25a', '#b9832a'], at: [0, 0.55, 1], vertical: true },
    pip: ['#fff0b8', '#f2b94a'],
    ring: '#f2c25a',
    ghost: 'rgba(255,215,130,0.35)',
  },
  UR: {
    frame: ['#ffc6ec', '#c6b4ff', '#9fe6ff', '#b9ffd6', '#ffe9a8'],
    frameW: 1.6,
    glow: '#c8a0ff',
    bg: NAVY,
    holo: { ...RAINBOW, opacity: 0.45 },
    sparkle: 1600,
    chip: ['#ffc6ec', '#c6b4ff', '#9fe6ff', '#b9ffd6'],
    name: { colors: ['#ffc6ec', '#c6b4ff', '#9fe6ff', '#b9ffd6', '#fff0a8'], at: [0, 0.25, 0.5, 0.75, 1] },
    pip: ['#9fe7ff', '#5aa6ff'],
    ring: '#c6b4ff',
    ghost: 'rgba(255,255,255,0.4)',
  },
};

/** CSS color-mix(in srgb, a p%, b) for two #RRGGBB colors, optionally see-through (for gradients that fade to it). */
export function mix(a: string, b: string, p: number, alpha = 1) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * p + ((pb >> shift) & 255) * (1 - p));
  return `rgba(${ch(16)}, ${ch(8)}, ${ch(0)}, ${alpha})`;
}

/** Name size in % of the card width so the name fits on one line (CJK glyphs ~1 em wide, Latin bold italic ~0.6). */
function nameSize(text: string, max: number, room: number) {
  const em = [...text].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.6), 0);
  return Math.min(max, room / Math.max(em, 1));
}

const SPARKS = [
  [7, 18, 0.35],
  [88, 12, 0.3],
  [76, 46, 0.45],
  [18, 52, 0.3],
  [52, 8, 0.35],
];

/**
 * A catch card front (63:88 in the grid, taller when big), the prototype's premium card v2: a face lit by the family color (violet for SR, gold
 * for SSR), dot texture, a diagonal light band, the English name as a huge outlined ghost behind a big centered fish
 * cut-out, a skewed rarity chip, the card number, and at the bottom the family tag, a heavy italic name, the second
 * name line and LV with 12 pips. A metal frame by rarity; SR and up add a moving foil band and sparkles. The big card
 * (not compact) adds a glass panel with the species' skills and three facts. Not caught yet: the same card under a
 * dark veil with a lock (Jimmy, 2026-12-12: the normal card, locked). Memoized: the grid re-renders on every filter,
 * menu or modal change, and redrawing 32 faces each time made taps lag.
 * A grid card (compact) is still: its foil and sparkles do not move, and the phone keeps the finished card as one
 * picture. With them moving, every card was drawn again on every frame (soft shadows, the foil's blend, two SVG
 * layers), which made the collection stutter while it scrolled (Jimmy, 2026-12-21). The big card still moves.
 */
export const FishCard = memo(function FishCard({ card, width, compact }: { card: Card; width: number; compact?: boolean }) {
  const { t } = useTranslation();
  const s = card.species;
  const u = width / 100; // like CSS cqw: 1% of the card's width
  const height = compact ? (width * 88) / 63 : width * BIG_CARD_RATIO;
  const look = LOOK[s.rarity];
  const tc = s.family.color;
  const photo = FISH_PHOTOS[s.code];
  const names = CATALOG_NAMES[s.code];
  const facts = CARD_FACTS[s.code];
  const locked = !card.owned;
  const level = card.level ?? 0;
  const zh = currentLanguage() === 'zh';
  const second = names ? (zh ? names.en : names.latin) : '';
  const glyph = FAMILY_GLYPHS[s.family.code];
  const inner = height - 2 * look.frameW * u;
  // The fish: as wide as fits (94%), at most 74% of the width tall per unit of aspect, inside the art box. The grid
  // card has no panel, so its art box is taller and the fish bigger (the prototype's container query at 230px).
  const art = compact ? { top: 12, height: 92, maxH: 90 } : { top: 10, height: 62, maxH: 60 };
  const fishW = photo ? Math.min(94 * u, 74 * u * photo.aspect, art.maxH * u * photo.aspect) : 70 * u;
  const fishH = photo ? fishW / photo.aspect : 0;
  // iOS draws a view's shadow from what it contains, so it follows the cut-out; Android and web need a CSS filter.
  const fishShade = Platform.select({
    ios: [
      { shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 3 * u, shadowOffset: { width: 0, height: 3.5 * u } },
      { shadowColor: tc, shadowOpacity: 0.6, shadowRadius: 2.5 * u, shadowOffset: { width: 0, height: 0 } },
    ],
    default: [
      { filter: `drop-shadow(0px ${3.5 * u}px ${3 * u}px rgba(0,0,0,0.6)) drop-shadow(0px 0px ${2.5 * u}px ${tc})` },
      {},
    ],
  });
  const ghostSize = names ? Math.min(21, 170 / names.en.length) * u : 0;
  const nameFont = nameSize(s.name, compact ? 10 : 10.5, 88) * u;
  const id = `c${s.code}${Math.round(width)}`;

  return (
    <View
      shouldRasterizeIOS={compact}
      renderToHardwareTextureAndroid={compact}
      style={[
        styles.frame,
        {
          width,
          height,
          borderRadius: 4.5 * u,
          padding: look.frameW * u,
          shadowColor: look.glow,
          shadowRadius: 5 * u,
          shadowOffset: { width: 0, height: s.rarity === 'R' ? 3 * u : 0 },
        },
      ]}
    >
      <LinearGradient
        colors={look.frame as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: 4.5 * u }]}
      />
      <View style={[styles.face, { borderRadius: 3.6 * u }]}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id={`${id}bg`} cx="50%" cy="38%" rx="90%" ry="60%" fx="50%" fy="38%">
              {look.bg.map(([c, p], i) => (
                <Stop key={i} offset={String([0, 0.55, 1][i])} stopColor={p ? mix(tc, c, p) : c} />
              ))}
            </RadialGradient>
            <Pattern id={`${id}dot`} width={3.2 * u} height={3.2 * u} patternUnits="userSpaceOnUse">
              <Circle cx={1.6 * u} cy={1.6 * u} r={0.5 * u} fill="rgba(255,255,255,0.16)" />
            </Pattern>
            <SvgGradient id={`${id}fade`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#fff" stopOpacity="1" />
              <Stop offset="0.55" stopColor="#fff" stopOpacity="0" />
            </SvgGradient>
            <Mask id={`${id}m`}>
              <Rect width="100%" height="100%" fill={`url(#${id}fade)`} />
            </Mask>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id}bg)`} />
        </Svg>
        {look.holo ? <Foil holo={look.holo} width={width} height={inner} moving={!compact} /> : null}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Rect width="100%" height="100%" fill={`url(#${id}dot)`} mask={`url(#${id}m)`} />
          {/* The diagonal light band */}
          <Polygon points={`${48 * u},0 ${66 * u},0 ${30 * u},${inner} ${12 * u},${inner}`} fill="rgba(255,255,255,0.07)" />
          {names ? (
            <SvgText
              x={50 * u}
              y={(compact ? 15 : 13) * u + ghostSize * 0.82}
              textAnchor="middle"
              fontSize={ghostSize}
              fontWeight="800"
              fontStyle="italic"
              letterSpacing={-0.5 * u}
              fill="none"
              stroke={look.ghost}
              strokeWidth={Math.max(0.6, 0.35 * u)}
            >
              {names.en.toUpperCase()}
            </SvgText>
          ) : null}
        </Svg>
        {look.sparkle ? <Sparkles period={look.sparkle} u={u} glow={s.rarity === 'SSR' ? '#ffd36b' : '#ffffff'} moving={!compact} /> : null}

        {/* The fish */}
        <View style={[styles.art, { top: art.top * u, height: art.height * u }]}>
          {photo ? (
            <View style={[fishShade[0], { transform: [{ rotate: '-4deg' }] }]}>
              <View style={fishShade[1]}>
                <Image
                  source={photo.source}
                  style={{ width: fishW, height: fishH }}
                  contentFit="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
            </View>
          ) : (
            <FishSilhouette width={fishW} color="rgba(255,255,255,0.22)" />
          )}
        </View>

        {/* Top row: family emblem, rarity chip, number */}
        <View style={[styles.top, { left: 4 * u, right: 4.5 * u, top: 4 * u }]}>
          <View style={styles.row}>
            <LinearGradient
              colors={[mix(tc, '#ffffff', 0.75), mix(tc, '#06101f', 0.75)]}
              start={{ x: 0.3, y: 0.2 }}
              end={{ x: 0.8, y: 1 }}
              style={[
                styles.emblem,
                {
                  width: 11 * u,
                  height: 11 * u,
                  borderRadius: 5.5 * u,
                  borderWidth: 0.5 * u,
                  borderColor: look.ring,
                  shadowColor: tc,
                  shadowRadius: 3 * u,
                },
              ]}
            >
              {glyph ? <SvgXml xml={`<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${glyph}</svg>`} width={6.6 * u} height={6.6 * u} /> : null}
            </LinearGradient>
            <LinearGradient
              colors={look.chip as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.chip, { marginLeft: 2.4 * u, paddingHorizontal: 3 * u, paddingVertical: 1.4 * u, borderRadius: 0.8 * u, gap: 1.6 * u }]}
            >
              <Text style={{ fontSize: 4.2 * u, fontWeight: '900', fontStyle: 'italic', color: '#0b1a2e' }}>{s.rarity}</Text>
              <Text style={{ fontSize: 3.6 * u, fontWeight: '600', color: '#0b1a2e' }}>{bi(RARITY_NAMES[s.rarity])}</Text>
            </LinearGradient>
          </View>
          <Text style={{ fontSize: 5 * u, fontWeight: '900', fontStyle: 'italic', color: 'rgba(255,255,255,0.85)' }}>
            # {String(s.card_no).padStart(3, '0')}
          </Text>
        </View>

        {/* Bottom: tag, name, second name, level */}
        <LinearGradient
          colors={['rgba(3,9,22,0)', 'rgba(3,9,22,0.7)', 'rgba(3,9,22,0.94)']}
          locations={[0, 0.22, 0.45]}
          style={[styles.bottom, { paddingTop: (compact ? 16 : 22) * u, paddingHorizontal: 4.5 * u, paddingBottom: 4.5 * u }]}
        >
          <View
            style={[
              styles.tag,
              {
                backgroundColor: mix(tc, '#171c28', 0.45),
                paddingHorizontal: 1.8 * u,
                paddingVertical: 0.9 * u,
                borderRadius: 0.7 * u,
                marginLeft: 1.5 * u,
                marginBottom: 1.6 * u,
                gap: 1 * u,
              },
            ]}
          >
            {glyph ? <SvgXml xml={`<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${glyph}</svg>`} width={3 * u} height={3 * u} /> : null}
            <Text style={{ fontSize: 2.7 * u, fontWeight: '900', fontStyle: 'italic', letterSpacing: 0.3 * u, color: '#e6f1ff' }}>
              {s.family.name.toUpperCase()}
            </Text>
          </View>
          <CardName text={s.name} size={nameFont} fill={look.name} id={id} width={width - 9 * u} />
          {second ? (
            <Text
              numberOfLines={1}
              style={{ marginTop: 1.2 * u, marginLeft: 1.5 * u, fontSize: 2.8 * u, fontWeight: '700', letterSpacing: 0.5 * u, color: 'rgba(220,232,250,0.6)' }}
            >
              {second.toUpperCase()}
            </Text>
          ) : null}
          <View
            style={[styles.row, { marginTop: 2.4 * u, marginLeft: 1.5 * u, marginBottom: compact ? 0 : 2.6 * u, gap: 2 * u }]}
            accessibilityLabel={`LV ${level} / ${LEVELS}`}
          >
            <Text style={{ fontSize: 3 * u, fontWeight: '900', fontStyle: 'italic', color: 'rgba(255,255,255,0.75)' }}>LV.{level || '–'}</Text>
            <View style={[styles.row, { gap: 0.8 * u }]}>
              {Array.from({ length: LEVELS }, (_, i) =>
                i < level ? (
                  <LinearGradient
                    key={i}
                    colors={look.pip}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.pip, { width: 2.4 * u, height: 1.2 * u, borderRadius: 0.3 * u, shadowColor: look.pip[1], shadowRadius: 1.2 * u }]}
                  />
                ) : (
                  <View key={i} style={[styles.pip, { width: 2.4 * u, height: 1.2 * u, borderRadius: 0.3 * u, backgroundColor: 'rgba(255,255,255,0.18)' }]} />
                ),
              )}
            </View>
          </View>

          {!compact ? (
            <View style={[styles.panel, { borderRadius: 2.6 * u, paddingHorizontal: 3.4 * u, paddingVertical: 2.4 * u }]}>
              {facts ? (
                <>
                  {facts.skills.map((sk, i) => (
                    <View key={i} style={[{ paddingVertical: 1.4 * u }, i ? styles.rule : null]}>
                      <View style={[styles.row, { gap: 2 * u }]}>
                        <View style={[styles.row, { gap: 0.6 * u }]}>
                          {[0, 1, 2].map((d) => (
                            <View key={d} style={{ width: 3 * u, height: 3 * u, borderRadius: 1.5 * u, backgroundColor: d <= i ? '#9fd0ff' : '#f2f6fb' }} />
                          ))}
                        </View>
                        <Text style={{ flex: 1, color: '#fff', fontSize: 3.6 * u, fontWeight: '800' }}>{bi(sk.name)}</Text>
                      </View>
                      <Text numberOfLines={2} style={{ marginTop: 0.8 * u, color: 'rgba(220,232,250,0.62)', fontSize: 2.7 * u, lineHeight: 3.7 * u }}>
                        {bi(sk.text)}
                      </Text>
                    </View>
                  ))}
                  <View style={[styles.facts, styles.rule, { marginTop: 1.4 * u, paddingTop: 1.8 * u }]}>
                    <Fact label={t('cards.avoid')} value={bi(facts.avoid)} u={u} />
                    <Fact label={t('cards.bait')} value={bi(facts.bait)} u={u} />
                    <Fact label={t('cards.time')} value={bi(facts.time)} u={u} />
                  </View>
                  <Text style={{ marginTop: 1.8 * u, color: 'rgba(220,232,250,0.5)', fontSize: 2.5 * u, fontStyle: 'italic' }}>
                    {t('cards.waterTemp', { range: facts.temp })}
                  </Text>
                </>
              ) : (
                <Text style={{ color: 'rgba(230,240,252,0.75)', fontSize: 3 * u }}>{t('cards.noArtYet')}</Text>
              )}
            </View>
          ) : null}
        </LinearGradient>

        {/* Inner edge highlight */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: 3.6 * u, borderWidth: Math.max(StyleSheet.hairlineWidth, 0.25 * u), borderColor: 'rgba(255,255,255,0.18)' },
          ]}
        />

        {locked ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil]}>
            <View style={[styles.art, { top: art.top * u, height: art.height * u, gap: 3 * u }]}>
              <View style={[styles.lock, { width: (compact ? 16 : 14) * u, height: (compact ? 16 : 14) * u, borderRadius: 8 * u }]}>
                <Lock size={(compact ? 7.5 : 6.5) * u} color="#fff" strokeWidth={2.4} />
              </View>
              {!compact ? (
                <View style={[styles.lockPill, { paddingHorizontal: 4 * u, paddingVertical: 1.6 * u, borderRadius: 5 * u }]}>
                  <Text style={{ color: '#fff', fontSize: 3.2 * u, fontWeight: '800', letterSpacing: 0.4 * u }}>{t('cards.notCaught')}</Text>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
});

/** The holo foil: a rainbow (or gold) band, color-dodged over the face, drifting slowly side to side; held still, it lies across the middle. */
function Foil({ holo, width, height, moving }: { holo: NonNullable<Look['holo']>; width: number; height: number; moving: boolean }) {
  const x = useSharedValue(moving ? 0 : 0.5);
  useEffect(() => {
    if (moving) x.set(withRepeat(withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [x, moving]);
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: -x.get() * 1.6 * width }] }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.foil, { opacity: holo.opacity }]}>
      <Animated.View style={[{ width: 2.6 * width, height }, drift]}>
        <LinearGradient
          colors={holo.colors as [string, string, ...string[]]}
          locations={holo.at as [number, number, ...number[]]}
          start={{ x: 0, y: 0.25 }}
          end={{ x: 1, y: 0.75 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

/** Five glints (SR and up), twinkling unless held still. */
function Sparkles({ period, u, glow, moving }: { period: number; u: number; glow: string; moving: boolean }) {
  const o = useSharedValue(1);
  useEffect(() => {
    if (moving) o.set(withRepeat(withTiming(0.25, { duration: period / 2, easing: Easing.inOut(Easing.ease) }), -1, true));
  }, [o, period, moving]);
  const twinkle = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, twinkle]}>
      {SPARKS.map(([x, y, r], i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            width: 2 * r * u,
            height: 2 * r * u,
            borderRadius: r * u,
            backgroundColor: '#fff',
            shadowColor: glow,
            shadowOpacity: 1,
            shadowRadius: 1.4 * u,
            shadowOffset: { width: 0, height: 0 },
          }}
        />
      ))}
    </Animated.View>
  );
}

/** The card's big italic name: white for R, a gradient fill (drawn as SVG text) for SR and up. */
function CardName({ text, size, fill, id, width }: { text: string; size: number; fill: Look['name']; id: string; width: number }) {
  if (!fill) {
    return (
      <Text
        numberOfLines={1}
        style={{
          fontSize: size,
          fontWeight: '900',
          color: '#fff',
          transform: [{ skewX: '-8deg' }],
          textShadowColor: 'rgba(0,0,0,0.5)',
          textShadowRadius: size * 0.3,
          textShadowOffset: { width: 0, height: size * 0.1 },
        }}
      >
        {text}
      </Text>
    );
  }
  return (
    <Svg width={width} height={size * 1.25} style={{ transform: [{ skewX: '-8deg' }] }} accessibilityLabel={text}>
      <Defs>
        <SvgGradient id={`${id}nm`} x1="0" y1="0" x2={fill.vertical ? '0' : '1'} y2={fill.vertical ? '1' : '0.2'}>
          {fill.colors.map((c, i) => (
            <Stop key={i} offset={String(fill.at[i])} stopColor={c} />
          ))}
        </SvgGradient>
      </Defs>
      <SvgText x={size * 0.06} y={size * 0.98} fontSize={size} fontWeight="900" fill={`url(#${id}nm)`} stroke="rgba(0,0,0,0.25)" strokeWidth={size * 0.015}>
        {text}
      </SvgText>
    </Svg>
  );
}

function Fact({ label, value, u }: { label: string; value: string; u: number }) {
  return (
    <View style={styles.fact}>
      <Text style={{ color: 'rgba(220,232,250,0.55)', fontSize: 2.4 * u, fontWeight: '600' }}>{label}</Text>
      <Text numberOfLines={1} style={{ marginTop: 1 * u, color: '#eaf2ff', fontSize: 2.8 * u, fontWeight: '700' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { shadowOpacity: 0.55, elevation: 8 },
  face: { flex: 1, overflow: 'hidden', backgroundColor: '#071426' },
  art: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  veil: { backgroundColor: 'rgba(3,8,18,0.5)' },
  lock: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockPill: { backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  emblem: { alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.6, shadowOffset: { width: 0, height: 0 } },
  foil: { overflow: 'hidden', mixBlendMode: 'color-dodge' },
  top: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', transform: [{ skewX: '-12deg' }] },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', transform: [{ skewX: '-10deg' }] },
  pip: { transform: [{ skewX: '-20deg' }], shadowOpacity: 0.7, shadowOffset: { width: 0, height: 0 } },
  panel: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.1)' },
  facts: { flexDirection: 'row' },
  fact: { flex: 1, minWidth: 0 },
});
