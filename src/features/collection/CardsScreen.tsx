import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownUp, Check, ChevronDown, LayoutGrid, Plus, Star } from 'lucide-react-native';
import Svg, { Defs, G, LinearGradient as SvgGradient, Path, Stop, SvgXml, Text as SvgText } from 'react-native-svg';
import { Trans, useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import type { Card, CardEvent, Collection } from '@/services/api/collection';
import { Block, Fonts, Rarity, Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { bi } from './bi';
import { useCollection, useSpecies } from './queries';
import { CardModal } from './components/CardModal';
import { FishCard, mix } from './components/FishCard';
import { LogCatchSheet } from './components/LogCatchSheet';
import { FAMILY_GLYPHS } from './data/art.generated';
import { COLLECTOR_TITLES, PHOTO_CREDITS } from './data/species-art';
import { collectorTitle } from './titles';

type Own = 'all' | 'have' | 'miss';
type Stars = 'all' | '1-3' | '4-6' | '7-9' | '10-12';
type Sort = 'no' | 'up' | 'dn';

const STARS: Stars[] = ['all', '1-3', '4-6', '7-9', '10-12'];
const GRID_GAP = 12;
/**
 * Cards are heavy to draw (art, foil, sparkles, two SVG layers each). The first screenful mounts with the page and the
 * rest follow in small batches when the JS thread is idle, so the push animation runs at once instead of waiting for
 * every card (Jimmy, 2026-12-12: tapping into the collection froze).
 */
const FIRST_CARDS = 4;
const CARD_BATCH = 6;
/** The hero's dark card: a cobalt glow in its corner fading into ink, with lime for what is reached. */
const HERO = ['#2B3BB0', '#17182A', '#0C0C11'] as const;
const SLANT = { transform: [{ skewX: '-8deg' }] };
/** Badge metal per collector level (grey, bronze, silver, blue, violet, gold, pink, legend), as in the prototype. */
const BADGE: [string, string][] = [
  ['#c9d3e0', '#7d8aa0'],
  ['#e7b98a', '#a8673a'],
  ['#d9e2ee', '#8b98ad'],
  ['#9fd0ff', '#2f7bff'],
  ['#c9b8ff', '#7c5cff'],
  ['#ffe7a3', '#d99a1f'],
  ['#ffc6ec', '#9fe6ff'],
  ['#fff0a8', '#ff8fd0'],
];

/**
 * The card collection, laid out like the prototype's: title with the cards/pond switch, the collector hero (badge,
 * title, ladder, all titles, rarity counts), underline tabs (all / caught / not yet), family pills, star and sort
 * menus, then the grid. Species not caught yet show the normal card, locked.
 *
 * This page keeps its own design inside the bait-box look (Jimmy, 2026-12-25: the block version of it "不好看", back
 * to the design before, theme kept): gradients, pills and slanted figures stay; only the fonts and the palette are the
 * theme's. Figures lean by a skew, because the theme's fonts have no slanted cut.
 */
export function CardsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { data: collection, error, refetch } = useCollection();
  const { data: species = [] } = useSpecies();
  const [own, setOwn] = useState<Own>('all');
  const [family, setFamily] = useState('all');
  const [stars, setStars] = useState<Stars>('all');
  const [sort, setSort] = useState<Sort>('no');
  const [open, setOpen] = useState<number | null>(null);
  const [logging, setLogging] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [shown, setShown] = useState(FIRST_CARDS);

  const cards = useMemo(() => collection?.cards ?? [], [collection]);
  const owned = cards.filter((c) => c.owned).length;
  const families = useMemo(() => {
    const seen = new Map<string, { code: string; name: string; color: string }>();
    cards.forEach((c) => seen.set(c.species.family.code, c.species.family));
    return [...seen.values()];
  }, [cards]);
  const [lo, hi] = stars === 'all' ? [0, 12] : stars.split('-').map(Number);
  const lv = (c: Card) => c.level ?? 0;
  const visible = cards
    .filter((c) => (own === 'all' || (own === 'have') === c.owned) && (family === 'all' || c.species.family.code === family))
    .filter((c) => lv(c) >= lo && lv(c) <= hi)
    .sort((a, b) => (sort === 'up' ? lv(a) - lv(b) : sort === 'dn' ? lv(b) - lv(a) : 0) || a.species.card_no - b.species.card_no);
  const cardWidth = (width - Spacing.md * 2 - GRID_GAP) / 2;
  useEffect(() => {
    if (shown >= visible.length) return;
    const id = requestIdleCallback(() => setShown((n) => n + CARD_BATCH));
    return () => cancelIdleCallback(id);
  }, [shown, visible.length]);

  const saved = async (code: string, event: CardEvent) => {
    setLogging(false);
    const all = (await refetch()).data?.cards ?? [];
    const at = all.findIndex((c) => c.species.code === code);
    const name = all[at]?.species.name ?? '';
    setBanner(
      event.unlocked
        ? t('cards.unlocked', { name, xp: event.xp_delta })
        : event.level_after > event.level_before
          ? t('cards.levelUp', { name, level: event.level_after, xp: event.xp_delta })
          : t('cards.xpGained', { name, xp: event.xp_delta }),
    );
    setOwn('all');
    setFamily('all');
    setStars('all');
    if (at >= 0) setOpen(at);
  };

  return (
    <Screen
      header={
        <NavHeader
          title=""
          right={
            <View style={styles.end}>
              <Button small label={t('logCatch.title')} icon={<Plus size={16} color={colors.onPrimary} />} onPress={() => setLogging(true)} />
            </View>
          }
        />
      }
      onRefresh={() => void refetch()}
    >
      <View style={styles.head}>
        <View style={styles.flex}>
          <AppText style={styles.title}>{t('cards.title')}</AppText>
          <Text style={[styles.sub, { color: colors.accentText }]}>COLLECTION</Text>
        </View>
        <View style={[styles.mode, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <LinearGradient colors={[mix(colors.accent, '#ffffff', 0.8), colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.modeOn}>
            <Text style={[styles.modeText, { color: colors.onAccent }]}>{t('cards.mode.cards')}</Text>
          </LinearGradient>
          <Pressable onPress={() => router.push('/me/pond')} accessibilityRole="button" style={styles.modeOff}>
            <Text style={[styles.modeText, { color: colors.textSecondary }]}>{t('cards.mode.pond')}</Text>
          </Pressable>
        </View>
      </View>

      {error && !collection ? <ErrorView message={error.message} onRetry={() => void refetch()} /> : null}
      {!collection && !error ? <LoadingView /> : null}
      {collection ? (
        <>
          <Hero collection={collection} owned={owned} />

          <View style={[styles.tabs, { borderBottomColor: colors.divider }]}>
            {(['all', 'have', 'miss'] as const).map((k) => {
              const on = own === k;
              return (
                <Pressable key={k} onPress={() => setOwn(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
                  <Text style={[styles.tabText, { color: on ? colors.text : colors.muted }]}>
                    {t(`cards.own.${k}`)}
                    <Text style={styles.tabCount}> {k === 'all' ? cards.length : k === 'have' ? owned : cards.length - owned}</Text>
                  </Text>
                  {on ? (
                    <LinearGradient
                      colors={[colors.accentText, mix(colors.accentText, '#ffffff', 0.6)]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.tabLine}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.types}>
            <TypePill label={t('cards.allFamilies')} color={colors.accent} on={family === 'all'} onPress={() => setFamily('all')} />
            {families.map((f) => (
              <TypePill key={f.code} label={f.name} color={f.color} glyph={f.code} on={family === f.code} onPress={() => setFamily(f.code)} />
            ))}
          </ScrollView>

          <View style={styles.bar}>
            <View style={styles.flex}>
              <Text style={[styles.res, { color: colors.textSecondary }]}>{t('cards.count', { count: visible.length })}</Text>
            </View>
            <Menu
              icon={<Star size={13} color={colors.accentText} fill={colors.accentText} />}
              value={stars}
              options={STARS.map((k) => ({ key: k, label: k === 'all' ? t('cards.stars.all') : t('cards.stars.range', { range: k.replace('-', '–') }) }))}
              onPick={setStars}
            />
            <Menu
              icon={<ArrowDownUp size={13} color={colors.accentText} />}
              value={sort}
              options={(['no', 'up', 'dn'] as const).map((k) => ({ key: k, label: t(`cards.sort.${k}`) }))}
              onPick={setSort}
            />
          </View>

          {visible.length ? (
            <View style={styles.grid}>
              {visible.slice(0, shown).map((c) => (
                <Pressable
                  key={c.species.code}
                  onPress={() => {
                    setBanner(null);
                    setOpen(cards.indexOf(c));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={c.owned ? c.species.name : `${c.species.name} · ${t('cards.locked')}`}
                >
                  <FishCard card={c} width={cardWidth} compact />
                </Pressable>
              ))}
            </View>
          ) : (
            <AppText tone="secondary">{t('cards.noMatch')}</AppText>
          )}
          <AppText variant="tiny" tone="secondary">
            {t('cards.artNote')} {PHOTO_CREDITS}
          </AppText>
        </>
      ) : null}
      <CardModal cards={cards} index={open} onIndex={setOpen} onClose={() => setOpen(null)} banner={banner} />
      <LogCatchSheet visible={logging} species={species} onClose={() => setLogging(false)} onSaved={saved} />
    </Screen>
  );
}

/** The collector hero: always the dark card look (like the card faces), in both themes. */
function Hero({ collection, owned }: { collection: Collection; owned: number }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const title = collectorTitle(owned);
  const total = collection.cards.length;
  const metal = BADGE[title.level - 1];
  const bold = <Text style={styles.heroBold} />;
  return (
    <LinearGradient colors={HERO} locations={[0, 0.45, 1]} start={{ x: 1, y: 0 }} end={{ x: 0.1, y: 1 }} style={styles.hero}>
      <View style={styles.heroTop}>
        <Svg width={54} height={62} viewBox="0 0 64 72">
          <Defs>
            <SvgGradient id="badge" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={metal[0]} />
              <Stop offset="1" stopColor={metal[1]} />
            </SvgGradient>
          </Defs>
          <Path d="M32 3 58 18v36L32 69 6 54V18Z" fill="url(#badge)" />
          <Path d="M32 10 52 21.5v29L32 62 12 50.5v-29Z" fill={HERO[2]} opacity={0.88} />
          <Path d="M32 10 52 21.5v29L32 62 12 50.5v-29Z" fill="none" stroke="url(#badge)" strokeWidth={1.5} />
          <G transform="translate(32 44) skewX(-8)">
            <SvgText x={0} y={0} textAnchor="middle" fontFamily={Fonts.black} fontSize={22} fill="url(#badge)">
              {title.level}
            </SvgText>
          </G>
        </Svg>
        <View style={styles.flex}>
          <Text style={styles.heroKicker}>
            LV.{title.level} · {t('cards.collectorTitle')}
          </Text>
          <Text style={styles.heroName} numberOfLines={1}>
            {bi(title.name)}
          </Text>
          <Text style={styles.heroEn}>{title.name[0].toUpperCase()}</Text>
        </View>
        <View style={styles.heroCount}>
          <Text style={styles.heroBig}>
            {owned}
            <Text style={styles.heroOf}>/{total}</Text>
          </Text>
          <Text style={styles.heroPct}>{t('cards.collectedPct', { pct: total ? Math.round((owned / total) * 100) : 0 })}</Text>
        </View>
      </View>

      <View style={styles.ladder}>
        {COLLECTOR_TITLES.map((_, k) =>
          k < title.level - 1 ? (
            <LinearGradient key={k} colors={['#F1FA9E', Block.lime]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.rung} />
          ) : k === title.level - 1 ? (
            <LinearGradient key={k} colors={['#F8FFCC', '#ffffff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.rung, styles.rungNow]} />
          ) : (
            <View key={k} style={[styles.rung, { backgroundColor: 'rgba(255,255,255,0.12)' }]} />
          ),
        )}
      </View>
      <View style={styles.nextRow}>
        <Text style={styles.next}>
          {title.next ? (
            <Trans i18nKey="cards.nextTitle" values={{ left: title.next.left, name: bi(title.next.name) }} components={{ b: bold }} />
          ) : (
            t('cards.topTitle')
          )}
        </Text>
        <Pressable onPress={() => setAll((v) => !v)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.more}>{all ? t('cards.hideTitles') : t('cards.allTitles')} ›</Text>
        </Pressable>
      </View>
      {all ? (
        <View style={styles.allTitles}>
          {COLLECTOR_TITLES.map((tl, k) => {
            const now = k === title.level - 1;
            return (
              <View key={k} style={[styles.titleCell, { opacity: now ? 1 : k < title.level ? 0.85 : 0.5 }, now && styles.titleNow]}>
                <Text style={styles.titleLv}>LV.{k + 1}</Text>
                <Text style={styles.titleName} numberOfLines={1}>
                  {bi(tl.name)}
                </Text>
                <Text style={styles.titleAt}>{t('cards.titleAt', { count: tl.at })}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      <View style={styles.rarities}>
        {collection.summary.by_rarity.map((r) => (
          <View key={r.rarity} style={styles.rarity}>
            <View style={[styles.rarityChip, { backgroundColor: Rarity[r.rarity] }]}>
              <Text style={styles.rarityChipText}>{r.rarity}</Text>
            </View>
            <Text style={styles.rarityNum}>
              {r.owned}
              <Text style={styles.rarityOf}>/{r.total}</Text>
            </Text>
            <View style={styles.rarityBar}>
              <View
                style={{
                  width: `${r.total ? (r.owned / r.total) * 100 : 0}%`,
                  height: '100%',
                  backgroundColor: Rarity[r.rarity],
                  shadowColor: Rarity[r.rarity],
                  shadowOpacity: 1,
                  shadowRadius: 4,
                }}
              />
            </View>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}

/** A family filter pill: a glossy square with the family glyph, then the name; filled with the family color when on. */
function TypePill({ label, color, glyph, on, onPress }: { label: string; color: string; glyph?: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const svg = glyph ? FAMILY_GLYPHS[glyph] : undefined;
  const inner = (
    <>
      <LinearGradient
        colors={on ? ['rgba(255,255,255,0.24)', 'rgba(255,255,255,0.18)'] : [mix(color, '#ffffff', 0.68), color]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={[styles.typeIcon, !on && { shadowColor: color }]}
      >
        {svg ? (
          <SvgXml xml={`<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`} width={19} height={19} />
        ) : (
          <LayoutGrid size={16} color={colors.onAccent} />
        )}
      </LinearGradient>
      <Text style={[styles.typeText, { color: on ? (glyph ? '#ffffff' : colors.onAccent) : colors.text }]}>{label}</Text>
    </>
  );
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}>
      {on ? (
        <LinearGradient
          colors={[mix(color, '#ffffff', 0.85), color]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.type, { borderColor: 'transparent' }]}
        >
          {inner}
        </LinearGradient>
      ) : (
        <View style={[styles.type, { backgroundColor: colors.surface, borderColor: colors.border }]}>{inner}</View>
      )}
    </Pressable>
  );
}

/** A pill that opens a small menu under it (the prototype's star and sort selects). */
function Menu<T extends string>({
  icon,
  value,
  options,
  onPick,
}: {
  icon: React.ReactNode;
  value: T;
  options: { key: T; label: string }[];
  onPick: (key: T) => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const ref = useRef<React.ComponentRef<typeof Pressable>>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const current = options.find((o) => o.key === value)?.label ?? '';
  return (
    <>
      <Pressable
        ref={ref}
        onPress={() => ref.current?.measureInWindow((x, y, w, h) => setAt({ top: y + h + 6, right: width - x - w }))}
        accessibilityRole="button"
        style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {icon}
        <Text style={[styles.pillText, { color: colors.text }]}>{current}</Text>
        <ChevronDown size={13} color={colors.muted} />
      </Pressable>
      <Modal visible={!!at} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setAt(null)}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setAt(null)} accessibilityLabel="close" />
        {at ? (
          <View style={[styles.menu, { top: at.top, right: at.right, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            {options.map((o) => (
              <Pressable
                key={o.key}
                onPress={() => {
                  onPick(o.key);
                  setAt(null);
                }}
                accessibilityRole="menuitem"
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: withAlpha(colors.accent, 0.12) }]}
              >
                <Text style={[styles.menuText, { color: o.key === value ? colors.accentText : colors.text }]}>{o.label}</Text>
                {o.key === value ? <Check size={15} color={colors.accentText} /> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  end: { alignItems: 'flex-end' },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: -Spacing.xs },
  title: { fontSize: 28, lineHeight: 34, fontFamily: Fonts.black, letterSpacing: -0.6 },
  sub: { marginTop: 4, alignSelf: 'flex-start', fontSize: 12, fontFamily: Fonts.black, letterSpacing: 2, ...SLANT },
  mode: { flexDirection: 'row', padding: 3, borderRadius: Radius.full, borderWidth: 1 },
  modeOn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: Radius.full },
  modeOff: { paddingHorizontal: 14, paddingVertical: 7 },
  modeText: { fontSize: 13, fontFamily: Fonts.bold },

  hero: {
    borderRadius: 26,
    padding: 18,
    paddingBottom: 16,
    overflow: 'hidden',
    shadowColor: '#05060F',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroKicker: { alignSelf: 'flex-start', fontSize: 10.5, fontFamily: Fonts.black, letterSpacing: 1, color: Block.lime, ...SLANT },
  heroName: { marginTop: 6, fontSize: 24, fontFamily: Fonts.black, color: '#ffffff', transform: [{ skewX: '-6deg' }] },
  heroEn: { marginTop: 5, fontSize: 10, fontFamily: Fonts.bold, letterSpacing: 1.6, color: 'rgba(255,255,255,0.5)' },
  heroCount: { alignItems: 'flex-end' },
  heroBig: { fontSize: 40, fontFamily: Fonts.black, letterSpacing: -1.5, color: '#ffffff', ...SLANT },
  heroOf: { fontSize: 18, letterSpacing: 0, color: Block.peri },
  heroPct: { marginTop: 4, fontSize: 11.5, fontFamily: Fonts.bold, color: Block.peri },
  ladder: { flexDirection: 'row', gap: 5, marginTop: 16, marginBottom: 8 },
  rung: { flex: 1, height: 6, borderRadius: 3, transform: [{ skewX: '-20deg' }] },
  rungNow: { shadowColor: '#EEFF8A', shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  next: { flex: 1, fontSize: 12.5, fontFamily: Fonts.medium, color: 'rgba(255,255,255,0.72)' },
  heroBold: { color: '#ffffff', fontFamily: Fonts.black },
  more: { fontSize: 12, fontFamily: Fonts.black, color: Block.lime },
  allTitles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  titleCell: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  titleNow: { backgroundColor: 'rgba(221,242,71,0.16)', borderWidth: 1, borderColor: 'rgba(221,242,71,0.5)' },
  titleLv: { fontSize: 10, fontFamily: Fonts.black, color: Block.lime, ...SLANT },
  titleName: { flex: 1, fontSize: 12.5, fontFamily: Fonts.black, color: '#ffffff' },
  titleAt: { fontSize: 10.5, fontFamily: Fonts.medium, color: 'rgba(255,255,255,0.55)' },
  rarities: { flexDirection: 'row', gap: 8, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  rarity: { flex: 1, gap: 6 },
  rarityChip: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4, transform: [{ skewX: '-10deg' }] },
  rarityChipText: { fontSize: 10.5, fontFamily: Fonts.black, color: Block.ink },
  rarityNum: { alignSelf: 'flex-start', fontSize: 20, fontFamily: Fonts.black, color: '#ffffff', ...SLANT },
  rarityOf: { fontSize: 12, color: Block.peri },
  rarityBar: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },

  tabs: { flexDirection: 'row', gap: 22, borderBottomWidth: 1, marginTop: 2 },
  tab: { paddingBottom: 10 },
  tabText: { fontSize: 17, fontFamily: Fonts.black },
  tabCount: { fontSize: 12 },
  tabLine: { position: 'absolute', left: '20%', right: '20%', bottom: -1, height: 3, borderRadius: 3 },

  bleed: { marginHorizontal: -Spacing.md, marginTop: -4 },
  types: { gap: 7, paddingHorizontal: Spacing.md, paddingVertical: 2 },
  type: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: Radius.full, paddingLeft: 6, paddingRight: 13, paddingVertical: 6 },
  typeIcon: {
    width: 26,
    height: 26,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.35,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },
  typeText: { fontSize: 12.5, fontFamily: Fonts.black },

  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -2 },
  res: { alignSelf: 'flex-start', fontSize: 12, fontFamily: Fonts.black, letterSpacing: 0.5, ...SLANT },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: Radius.full, paddingLeft: 10, paddingRight: 8, paddingVertical: 7 },
  pillText: { fontSize: 12.5, fontFamily: Fonts.bold },
  menu: {
    position: 'absolute',
    minWidth: 170,
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  menuText: { fontSize: 14, fontFamily: Fonts.bold },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
});
