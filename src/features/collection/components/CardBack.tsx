import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { Href } from 'expo-router';
import { Heart, Lock } from 'lucide-react-native';
import Svg, { Polygon } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/i18n';
import type { Card, Catch } from '@/services/api/collection';
import type { PersonCard } from '@/services/api/people';
import { photoUrl, type Post } from '@/services/api/posts';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { GoldFoil, type RarityTier } from '@/theme';
import { Avatar } from '@/features/people/Avatar';
import { bi } from '../bi';
import { cmToIn, gToLb } from '../catch-form';
import { useCollection } from '../queries';
import { CARD_FACTS, CATALOG_NAMES, FISH_PHOTOS } from '../data/species-art';
import { BIG_CARD_RATIO, mix } from './FishCard';
import { FishSilhouette } from './FishSilhouette';

/** The inner frame line and the rarity chip of the foot strip, per rarity (the prototype's .t-* back). */
const TIER: Record<RarityTier, { line: string; chip: string[] | null; chipText: string }> = {
  R: { line: 'rgba(255,255,255,0.88)', chip: null, chipText: '#fff' },
  SR: { line: '#d9c9ff', chip: null, chipText: '#e2d6ff' },
  SSR: { line: '#f6d77e', chip: [...GoldFoil], chipText: '#2a1c00' },
  UR: { line: '#ffc6ec', chip: ['#ffc6ec', '#c6b4ff', '#9fe6ff', '#b9ffd6', '#fff0a8'], chipText: '#22183a' },
};

type Props = {
  card: Card;
  width: number;
  /** The angler's newest post of this species (card-post.ts postFor), null when there is none. */
  post: Post | null;
  /** Who is signed in, for the avatar row when there is no post. */
  me: PersonCard | null;
  /** Leaves the card for another page (closes the modal first). */
  onOpen: (href: Href) => void;
};

/**
 * The back of a card, the prototype's "my catch" post (fish-cards.html back()): the angler's catch photo over the top
 * half fading into the family color, an inset white frame, who / where, the day, four numbers, caption, tags, rig,
 * likes and a "view post" button. No post of this species yet: the species art and the logged catches instead, with a
 * button to post one. Not caught: a dark locked back with tips on how to catch it (Jimmy, 2026-12-12).
 */
export function CardBack({ card, width, post, me, onOpen }: Props) {
  const { t } = useTranslation();
  const unit = useResearchPrefs((p) => p.tempUnit);
  const total = useCollection().data?.summary.total ?? 0;
  const s = card.species;
  const u = width / 100; // like CSS cqw: 1% of the card's width
  const height = width * BIG_CARD_RATIO; // same size as the big front, so flipping keeps the card's shape
  const tc = s.family.color;
  const tier = TIER[s.rarity];
  const names = CATALOG_NAMES[s.code];
  const no = String(s.card_no).padStart(3, '0');
  const bg = (alpha: number) => mix(tc, '#15232a', 0.5, alpha);

  const frame = (
    <>
      <View
        pointerEvents="none"
        style={[
          styles.line,
          { left: 3.6 * u, right: 3.6 * u, top: 3.6 * u, bottom: 8.4 * u, borderRadius: 3.2 * u, borderWidth: Math.max(1, 0.4 * u), borderColor: tier.line },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.gem,
          {
            width: 3 * u,
            height: 3 * u,
            left: 50 * u - 1.5 * u,
            top: height - 8.4 * u - 1.5 * u,
            backgroundColor: tc,
            borderWidth: Math.max(1, 0.35 * u),
            borderColor: tier.line,
          },
        ]}
      />
      <View style={[styles.foot, { left: 5.6 * u, right: 5.6 * u, bottom: 2.3 * u }]}>
        <Text style={{ fontSize: 2.3 * u, fontWeight: '700', letterSpacing: 0.2 * u, color: 'rgba(255,255,255,0.78)' }}>
          {no}/{String(total || s.card_no).padStart(3, '0')} · {(card.owned ? t('cards.myCatch') : t('cards.title')).toUpperCase()}
        </Text>
        <Chip tier={tier} rarity={s.rarity} u={u} />
      </View>
    </>
  );

  if (!card.owned) {
    const facts = CARD_FACTS[s.code];
    const tips = facts
      ? [
          [t('cards.avoid'), bi(facts.avoid)],
          [t('cards.bait'), bi(facts.bait)],
          [t('cards.time'), bi(facts.time)],
          [t('cards.back.temp'), facts.temp],
        ]
      : [];
    return (
      <View style={[styles.box, { width, height, borderRadius: 4.5 * u, backgroundColor: '#0b1418' }]}>
        <Scene code={s.code} tc={tc} u={u} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6,12,15,0.84)' }]} />
        {frame}
        <View style={[styles.locked, { top: 8 * u, left: 8 * u, right: 8 * u, bottom: 13 * u, gap: 2.6 * u }]}>
          <Text style={{ fontSize: 2.4 * u, fontWeight: '800', letterSpacing: 0.35 * u, color: mix(tc, '#ffffff', 0.5) }}>
            {t('cards.back.lockedNo', { no })}
          </Text>
          <View>
            <Text style={{ fontSize: 7.4 * u, fontWeight: '900', color: '#fff' }} numberOfLines={1}>
              {s.name}
            </Text>
            {names ? (
              <Text style={{ marginTop: 0.6 * u, fontSize: 2.6 * u, fontWeight: '700', letterSpacing: 0.4 * u, color: 'rgba(255,255,255,0.5)' }}>
                {names.en.toUpperCase()}
              </Text>
            ) : null}
          </View>
          <View style={{ gap: 2 * u, marginTop: 1 * u }}>
            {tips.map(([k, v]) => (
              <View key={k} style={[styles.tip, { paddingTop: 2 * u, borderTopWidth: Math.max(StyleSheet.hairlineWidth, 0.25 * u) }]}>
                <Text style={{ fontSize: 2.3 * u, fontWeight: '800', letterSpacing: 0.25 * u, color: '#fff' }}>{k.toUpperCase()}</Text>
                <Text style={{ marginTop: 0.5 * u, fontSize: 3.1 * u, lineHeight: 4.6 * u, color: 'rgba(255,255,255,0.8)' }}>{v}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.row, { marginTop: 'auto', gap: 1.6 * u }]}>
            <Lock size={3 * u} color="rgba(255,255,255,0.7)" strokeWidth={2.4} />
            <Text style={{ flex: 1, fontSize: 2.9 * u, fontStyle: 'italic', color: 'rgba(255,255,255,0.7)' }}>{t('cards.back.unlock')}</Text>
          </View>
        </View>
      </View>
    );
  }

  const locale = currentLocale();
  const day = (iso: string, time: boolean) => {
    const d = new Date(iso);
    const date = d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
    return time ? `${date} · ${d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}` : date;
  };
  const temp = (f: number | undefined) => (f === undefined ? '—' : `${Math.round(unit === 'C' ? ((f - 32) * 5) / 9 : f)}°${unit}`);
  const photo = post?.photos[0];
  const who = post ? { name: post.author, handle: post.author_handle ?? '', avatar: post.author_avatar } : me;
  const latest: Catch | undefined = card.latest[0];
  const spot = post?.water ?? latest?.water ?? '';
  const heaviest = Math.max(0, ...card.latest.map((c) => c.weight_g ?? 0));

  const when = post
    ? [
        post.caught_at ? day(post.caught_at, post.caught_at.includes('T')) : day(`${post.fished_on}T12:00`, false),
        [post.county, post.state].filter(Boolean).join(', '),
      ]
    : [latest ? day(latest.caught_at, true) : '', card.first_caught_at ? t('cards.back.firstAt', { date: day(card.first_caught_at, false) }) : ''];
  const stats = post
    ? [
        [post.length_in ? `${post.length_in}"` : '—', t('cards.back.len')],
        [post.weight_lb ? `${post.weight_lb} lb` : '—', t('cards.back.wt')],
        [temp(post.conditions.at_catch?.water?.water_temp_f ?? post.conditions.river?.water_temp?.now), t('cards.back.water')],
        [`×${post.count}`, t('cards.back.caught')],
      ]
    : [
        [card.best_length_cm ? `${cmToIn(card.best_length_cm)}"` : '—', t('cards.back.best')],
        [heaviest ? `${gToLb(heaviest)} lb` : '—', t('cards.back.heaviest')],
        [`×${card.catches_count}`, t('cards.back.times')],
        [`LV.${card.level ?? 1}`, t('cards.back.level')],
      ];
  const tags = post
    ? [post.water, s.family.name]
        .filter(Boolean)
        .map((x) => `#${x!.replace(/\s+/g, '')}`)
        .join('  ')
    : '';
  const button = post
    ? { label: t('cards.back.view'), href: { pathname: '/post/[id]', params: { id: post.id } } as Href }
    : { label: t('cards.back.share'), href: { pathname: '/log', params: { species: names?.en ?? s.name } } as Href };

  return (
    <View style={[styles.box, { width, height, borderRadius: 4.5 * u, backgroundColor: bg(1) }]}>
      <View style={[styles.photo, { height: height * 0.56 }]}>
        {photo ? (
          <Image
            source={photoUrl(photo, !!photo.video)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Scene code={s.code} tc={tc} u={u} />
        )}
      </View>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0)', bg(0), bg(0.92), bg(1)]}
        locations={[0, 0.2, 0.36, 0.52, 0.58]}
        style={StyleSheet.absoluteFill}
      />
      {frame}

      {who ? (
        <View style={[styles.row, styles.who, { left: 7 * u, right: 7 * u, top: 7 * u, gap: 2.2 * u }]}>
          <View style={{ borderRadius: 4 * u, borderWidth: Math.max(1, 0.4 * u), borderColor: '#fff' }}>
            <Avatar name={who.name || who.handle} url={who.avatar} size={7.4 * u} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.shadow, { fontSize: 3.4 * u, fontWeight: '800', color: '#fff' }]} numberOfLines={1}>
              {who.handle || who.name}
            </Text>
            {spot ? (
              <Text style={[styles.shadow, { fontSize: 2.6 * u, color: 'rgba(255,255,255,0.9)' }]} numberOfLines={1}>
                {spot}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      {post && post.photos.length > 1 ? (
        <View
          style={[
            styles.row,
            styles.dots,
            {
              top: height * 0.56 - 7 * u,
              left: 50 * u - post.photos.length * 1.3 * u - 1.6 * u,
              paddingHorizontal: 1.6 * u,
              height: 3.6 * u,
              gap: 1 * u,
              borderRadius: 2 * u,
            },
          ]}
        >
          {post.photos.slice(0, 6).map((p, i) => (
            <View key={p.id} style={{ width: 1.4 * u, height: 1.4 * u, borderRadius: 0.7 * u, backgroundColor: i ? 'rgba(255,255,255,0.45)' : '#fff' }} />
          ))}
        </View>
      ) : null}

      <View style={[styles.post, { left: 7 * u, right: 7 * u, top: height * 0.56, bottom: 12.4 * u, gap: 2.6 * u }]}>
        <View style={[styles.row, { justifyContent: 'space-between', gap: 2 * u }]}>
          <Text style={{ fontSize: 2.6 * u, color: 'rgba(255,255,255,0.62)' }}>{when[0]}</Text>
          <Text style={{ flexShrink: 1, fontSize: 2.6 * u, color: 'rgba(255,255,255,0.62)' }} numberOfLines={1}>
            {when[1]}
          </Text>
        </View>
        <View style={[styles.row, { gap: 1.4 * u }]}>
          {stats.map(([value, label]) => (
            <View key={label} style={[styles.stat, { borderRadius: 1.8 * u, paddingVertical: 1.5 * u }]}>
              <Text style={{ fontSize: 4.2 * u, fontWeight: '900', color: '#fff' }} numberOfLines={1} adjustsFontSizeToFit>
                {value}
              </Text>
              <Text style={{ marginTop: 0.3 * u, fontSize: 2.2 * u, color: 'rgba(255,255,255,0.62)' }} numberOfLines={1}>
                {label}
              </Text>
            </View>
          ))}
        </View>
        {post ? (
          <>
            {post.note ? (
              <Text style={{ fontSize: 3.1 * u, lineHeight: 4.9 * u, color: 'rgba(255,255,255,0.9)' }} numberOfLines={4}>
                {post.note}
              </Text>
            ) : null}
            {tags ? <Text style={{ marginTop: -0.6 * u, fontSize: 2.8 * u, fontWeight: '700', color: mix(tc, '#ffffff', 0.45) }}>{tags}</Text> : null}
            {post.rig ? (
              <Text style={{ fontSize: 2.7 * u, lineHeight: 4.1 * u, color: 'rgba(255,255,255,0.66)' }} numberOfLines={2}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>{t('cards.back.rig')} </Text>
                {post.rig}
              </Text>
            ) : null}
          </>
        ) : card.latest.length ? (
          <View>
            <Text style={{ fontSize: 2.3 * u, fontWeight: '800', letterSpacing: 0.25 * u, color: mix(tc, '#ffffff', 0.45), marginBottom: 0.6 * u }}>
              {t('cards.back.recent').toUpperCase()}
            </Text>
            {card.latest.slice(0, 3).map((c) => (
              <View
                key={c.id}
                style={[styles.row, styles.logRow, { paddingVertical: 1.3 * u, gap: 2 * u, borderBottomWidth: Math.max(StyleSheet.hairlineWidth, 0.2 * u) }]}
              >
                <Text style={{ flex: 1, fontSize: 2.8 * u, fontWeight: '600', color: 'rgba(255,255,255,0.88)' }} numberOfLines={1}>
                  {day(c.caught_at, false)}
                  {c.water ? `  ·  ${c.water}` : ''}
                </Text>
                <Text style={{ fontSize: 2.8 * u, color: 'rgba(255,255,255,0.62)' }} numberOfLines={1}>
                  {[c.length_cm ? `${cmToIn(c.length_cm)}"` : '', c.bait ?? ''].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={[styles.row, { marginTop: 'auto', justifyContent: 'space-between', gap: 2 * u }]}>
          {post ? (
            <View style={[styles.row, { gap: 1 * u }]}>
              <Heart size={2.6 * u} color="rgba(255,255,255,0.72)" fill="rgba(255,255,255,0.72)" />
              <Text style={{ fontSize: 2.5 * u, color: 'rgba(255,255,255,0.72)' }}>
                {post.likes} · {t('cards.back.comments', { count: post.comments })}
              </Text>
            </View>
          ) : (
            <Text style={{ flex: 1, fontSize: 2.4 * u, lineHeight: 3.5 * u, fontStyle: 'italic', color: 'rgba(255,255,255,0.6)' }}>
              {t('cards.back.noPost')}
            </Text>
          )}
          <Pressable
            onPress={() => onOpen(button.href)}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => [styles.button, { paddingHorizontal: 3.4 * u, paddingVertical: 1.4 * u, borderRadius: 5 * u }, pressed && styles.pressed]}
          >
            <Text style={{ fontSize: 2.6 * u, fontWeight: '800', color: '#0b1114' }}>{button.label}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** The species art on dark water, for a card back without a catch photo. */
function Scene({ code, tc, u }: { code: string; tc: string; u: number }) {
  const photo = FISH_PHOTOS[code];
  const fishW = photo ? Math.min(80 * u, 46 * u * photo.aspect) : 64 * u;
  return (
    <LinearGradient colors={[mix(tc, '#2b5a66', 0.42), mix(tc, '#0b1b22', 0.28)]} style={[StyleSheet.absoluteFill, styles.scene]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Polygon points={`${30 * u},0 ${46 * u},0 ${26 * u},${200 * u} ${6 * u},${200 * u}`} fill="rgba(255,255,255,0.06)" />
        <Polygon points={`${58 * u},0 ${66 * u},0 ${54 * u},${200 * u} ${40 * u},${200 * u}`} fill="rgba(255,255,255,0.04)" />
      </Svg>
      {photo ? (
        <View
          style={[
            styles.fishShade,
            { transform: [{ rotate: '-4deg' }] },
            Platform.OS === 'web'
              ? { filter: `drop-shadow(0px ${3 * u}px ${3 * u}px rgba(0,0,0,0.55))` }
              : { shadowRadius: 3 * u, shadowOffset: { width: 0, height: 3 * u } },
          ]}
        >
          <Image source={photo.source} style={{ width: fishW, height: fishW / photo.aspect }} contentFit="contain" accessibilityIgnoresInvertColors />
        </View>
      ) : (
        <FishSilhouette width={fishW} color="rgba(255,255,255,0.2)" />
      )}
    </LinearGradient>
  );
}

function Chip({ tier, rarity, u }: { tier: (typeof TIER)[RarityTier]; rarity: RarityTier; u: number }) {
  const text = <Text style={{ fontSize: 2.5 * u, fontWeight: '900', fontStyle: 'italic', color: tier.chipText }}>{rarity}</Text>;
  const box = { paddingHorizontal: 1.6 * u, paddingVertical: 0.3 * u, borderRadius: 0.7 * u };
  if (tier.chip)
    return (
      <LinearGradient colors={tier.chip as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={box}>
        {text}
      </LinearGradient>
    );
  return <View style={[box, rarity === 'SR' && { borderWidth: Math.max(1, 0.25 * u), borderColor: '#c9b6ff' }]}>{text}</View>;
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)' },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  scene: { alignItems: 'center', justifyContent: 'center' },
  fishShade: { shadowColor: '#000', shadowOpacity: 0.55 },
  line: { position: 'absolute' },
  gem: { position: 'absolute', transform: [{ rotate: '45deg' }] },
  foot: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  who: { position: 'absolute' },
  shadow: { textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  dots: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.45)' },
  post: { position: 'absolute' },
  stat: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  logRow: { borderBottomColor: 'rgba(255,255,255,0.12)' },
  button: { backgroundColor: '#fff' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  locked: { position: 'absolute' },
  tip: { borderTopColor: 'rgba(255,255,255,0.15)' },
});
