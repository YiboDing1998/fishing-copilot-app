import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDownUp, Check, ChevronDown, LayoutGrid, Plus, Star } from 'lucide-react-native';
import Svg, { Path, SvgXml, Text as SvgText } from 'react-native-svg';
import { Trans, useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import type { Card, CardEvent, Collection } from '@/services/api/collection';
import { Block, Fonts, Radius, Spacing, useTheme, type RarityTier } from '@/theme';
import { bi } from './bi';
import { useCollection, useSpecies } from './queries';
import { CardModal } from './components/CardModal';
import { FishCard } from './components/FishCard';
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
/** Badge colour per collector level (grey, bronze, silver, blue, violet, gold, pink, legend), as in the prototype. */
const BADGE = ['#C9D3E0', '#E7B98A', '#D9E2EE', '#9FD0FF', '#C9B8FF', '#FFE08A', '#FFC6EC', '#FFF0A8'];
/** The tile each rarity's count sits on: the tier's colour, lightened so ink type reads on it. */
const RARITY_BLOCK: Record<RarityTier, string> = { R: '#8FC0FF', SR: '#C9B8FF', SSR: '#FFC94A', UR: '#FF9DB8' };

/**
 * The card collection: title with the cards/pond switch, the collector hero on the cobalt block (badge, title, ladder,
 * all titles), a tile per rarity, underline tabs (all / caught / not yet), family filters, star and sort menus, then
 * the grid. Species not caught yet show the normal card, locked. The cards themselves stay artwork.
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
              <Button small label={t('logCatch.title')} icon={<Plus size={17} color={colors.onPrimary} strokeWidth={3} />} onPress={() => setLogging(true)} />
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
        <View style={[styles.mode, { backgroundColor: colors.surface }]}>
          <View style={[styles.modeOn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.modeText, { color: colors.onPrimary }]}>{t('cards.mode.cards')}</Text>
          </View>
          <Pressable onPress={() => router.push('/me/pond')} accessibilityRole="button" style={styles.modeOff}>
            <Text style={[styles.modeText, { color: colors.text }]}>{t('cards.mode.pond')}</Text>
          </Pressable>
        </View>
      </View>

      {error && !collection ? <ErrorView message={error.message} onRetry={() => void refetch()} /> : null}
      {!collection && !error ? <LoadingView /> : null}
      {collection ? (
        <>
          <Hero collection={collection} owned={owned} />

          <View style={styles.tabs}>
            {(['all', 'have', 'miss'] as const).map((k) => {
              const on = own === k;
              return (
                <Pressable key={k} onPress={() => setOwn(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
                  <Text style={[styles.tabText, { color: on ? colors.text : colors.muted }]}>
                    {t(`cards.own.${k}`)}
                    <Text style={styles.tabCount}> {k === 'all' ? cards.length : k === 'have' ? owned : cards.length - owned}</Text>
                  </Text>
                  {on ? <View style={styles.tabLine} /> : null}
                </Pressable>
              );
            })}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.types}>
            <TypePill label={t('cards.allFamilies')} color={Block.lime} on={family === 'all'} onPress={() => setFamily('all')} />
            {families.map((f) => (
              <TypePill key={f.code} label={f.name} color={f.color} glyph={f.code} on={family === f.code} onPress={() => setFamily(f.code)} />
            ))}
          </ScrollView>

          <View style={styles.bar}>
            <Text style={[styles.res, { color: colors.textSecondary }]}>{t('cards.count', { count: visible.length })}</Text>
            <Menu
              icon={<Star size={14} color={colors.text} fill={colors.text} />}
              value={stars}
              options={STARS.map((k) => ({ key: k, label: k === 'all' ? t('cards.stars.all') : t('cards.stars.range', { range: k.replace('-', '–') }) }))}
              onPick={setStars}
            />
            <Menu
              icon={<ArrowDownUp size={14} color={colors.text} />}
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

/** The collector hero on the cobalt block, then a tile per rarity. The same in both themes. */
function Hero({ collection, owned }: { collection: Collection; owned: number }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const title = collectorTitle(owned);
  const total = collection.cards.length;
  const bold = <Text style={styles.heroBold} />;
  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Svg width={54} height={62} viewBox="0 0 64 72">
            <Path d="M32 4 57 18.5v35L32 68 7 53.5v-35Z" fill={BADGE[title.level - 1]} stroke={Block.ink} strokeWidth={3} strokeLinejoin="round" />
            <SvgText x={32} y={45} textAnchor="middle" fontFamily={Fonts.black} fontSize={25} fill={Block.ink}>
              {title.level}
            </SvgText>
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
          {COLLECTOR_TITLES.map((_, k) => (
            <View key={k} style={[styles.rung, k < title.level - 1 ? styles.rungDone : k === title.level - 1 ? styles.rungNow : null]} />
          ))}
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
                <View key={k} style={[styles.titleCell, { opacity: now || k < title.level ? 1 : 0.6 }, now && styles.titleNow]}>
                  <Text style={[styles.titleLv, now && styles.ink]}>LV.{k + 1}</Text>
                  <Text style={[styles.titleName, now && styles.ink]} numberOfLines={1}>
                    {bi(tl.name)}
                  </Text>
                  <Text style={[styles.titleAt, now && styles.ink]}>{t('cards.titleAt', { count: tl.at })}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.rarities}>
        {collection.summary.by_rarity.map((r) => (
          <View key={r.rarity} style={[styles.rarity, { backgroundColor: RARITY_BLOCK[r.rarity] }]}>
            <Text style={styles.rarityName}>{r.rarity}</Text>
            <Text style={styles.rarityNum}>
              {r.owned}
              <Text style={styles.rarityOf}>/{r.total}</Text>
            </Text>
            <View style={styles.rarityBar}>
              <View style={[styles.rarityFill, { width: `${r.total ? (r.owned / r.total) * 100 : 0}%` }]} />
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

/** A family filter: the family's glyph on its colour, then the name; the block turns ink when it is the chosen one. */
function TypePill({ label, color, glyph, on, onPress }: { label: string; color: string; glyph?: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const svg = glyph ? FAMILY_GLYPHS[glyph] : undefined;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.type, { backgroundColor: on ? colors.primary : colors.surface }]}
    >
      <View style={[styles.typeIcon, { backgroundColor: color }]}>
        {svg ? (
          <SvgXml xml={`<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`} width={19} height={19} />
        ) : (
          <LayoutGrid size={16} color={Block.ink} />
        )}
      </View>
      <Text style={[styles.typeText, { color: on ? colors.onPrimary : colors.text }]}>{label}</Text>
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
        style={[styles.pill, { backgroundColor: colors.surface }]}
      >
        {icon}
        <Text style={[styles.pillText, { color: colors.text }]}>{current}</Text>
        <ChevronDown size={14} color={colors.text} strokeWidth={3} />
      </Pressable>
      <Modal visible={!!at} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setAt(null)}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setAt(null)} accessibilityLabel="close" />
        {at ? (
          <View style={[styles.menu, { top: at.top, right: at.right, backgroundColor: colors.surface, borderColor: colors.text }]}>
            {options.map((o) => (
              <Pressable
                key={o.key}
                onPress={() => {
                  onPick(o.key);
                  setAt(null);
                }}
                accessibilityRole="menuitem"
                style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceRaised }]}
              >
                <Text style={[styles.menuText, { color: o.key === value ? colors.accentText : colors.text }]}>{o.label}</Text>
                {o.key === value ? <Check size={16} color={colors.accentText} strokeWidth={3} /> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const WHITE = '#FFFFFF';

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  end: { alignItems: 'flex-end' },
  ink: { color: Block.ink },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: -Spacing.xs },
  title: { fontFamily: Fonts.black, fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
  sub: { marginTop: 2, fontFamily: Fonts.black, fontSize: 11.5, letterSpacing: 2 },
  mode: { flexDirection: 'row', padding: 4, borderRadius: Radius.lg - 2 },
  modeOn: { paddingHorizontal: 14, height: 36, justifyContent: 'center', borderRadius: Radius.md - 2 },
  modeOff: { paddingHorizontal: 14, height: 36, justifyContent: 'center' },
  modeText: { fontFamily: Fonts.black, fontSize: 13.5 },

  hero: { borderRadius: Radius.xxl, padding: 18, paddingBottom: 16, backgroundColor: Block.cobalt },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroKicker: { fontFamily: Fonts.bold, fontSize: 11, letterSpacing: 0.6, color: WHITE, opacity: 0.86 },
  heroName: { marginTop: 4, fontFamily: Fonts.black, fontSize: 25, lineHeight: 31, letterSpacing: -0.5, color: WHITE },
  heroEn: { marginTop: 3, fontFamily: Fonts.bold, fontSize: 10, letterSpacing: 1.6, color: WHITE, opacity: 0.62 },
  heroCount: { alignItems: 'flex-end' },
  heroBig: { fontFamily: Fonts.black, fontSize: 46, lineHeight: 48, letterSpacing: -2, color: Block.lime },
  heroOf: { fontSize: 19, letterSpacing: 0, color: Block.lime },
  heroPct: { marginTop: 2, fontFamily: Fonts.bold, fontSize: 11.5, color: WHITE, opacity: 0.86 },
  ladder: { flexDirection: 'row', gap: 5, marginTop: 16, marginBottom: 10 },
  rung: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.24)' },
  rungDone: { backgroundColor: Block.lime },
  rungNow: { backgroundColor: WHITE },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  next: { flex: 1, fontFamily: Fonts.medium, fontSize: 12.5, color: WHITE },
  heroBold: { color: WHITE, fontFamily: Fonts.black },
  more: { fontFamily: Fonts.black, fontSize: 12.5, color: Block.lime },
  allTitles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  titleCell: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 9, borderRadius: Radius.md - 2, backgroundColor: 'rgba(255,255,255,0.14)' },
  titleNow: { backgroundColor: Block.lime },
  titleLv: { fontFamily: Fonts.black, fontSize: 10, color: Block.lime },
  titleName: { flex: 1, fontFamily: Fonts.bold, fontSize: 12.5, color: WHITE },
  titleAt: { fontFamily: Fonts.medium, fontSize: 10.5, color: WHITE, opacity: 0.8 },
  rarities: { flexDirection: 'row', gap: 6, marginTop: -Spacing.sm },
  rarity: { flex: 1, gap: 2, borderRadius: Radius.lg, paddingHorizontal: 11, paddingTop: 10, paddingBottom: 11 },
  rarityName: { fontFamily: Fonts.black, fontSize: 12.5, color: Block.ink },
  rarityNum: { fontFamily: Fonts.black, fontSize: 24, lineHeight: 28, letterSpacing: -0.5, color: Block.ink },
  rarityOf: { fontSize: 13, letterSpacing: 0, color: Block.ink },
  rarityBar: { height: 5, borderRadius: 3, marginTop: 3, backgroundColor: 'rgba(20,20,24,0.16)', overflow: 'hidden' },
  rarityFill: { height: '100%', borderRadius: 3, backgroundColor: Block.ink },

  tabs: { flexDirection: 'row', gap: 22, marginTop: 2 },
  tab: { paddingBottom: 9 },
  tabText: { fontFamily: Fonts.black, fontSize: 17 },
  tabCount: { fontFamily: Fonts.bold, fontSize: 12.5 },
  tabLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, borderRadius: 2, backgroundColor: Block.coral },

  bleed: { marginHorizontal: -Spacing.md, marginTop: -4 },
  types: { gap: 6, paddingHorizontal: Spacing.md, paddingVertical: 2 },
  type: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: Radius.md, paddingLeft: 7, paddingRight: 13, height: 42 },
  typeIcon: { width: 28, height: 28, borderRadius: Radius.sm - 1, alignItems: 'center', justifyContent: 'center' },
  typeText: { fontFamily: Fonts.bold, fontSize: 13.5 },

  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -2 },
  res: { flex: 1, fontFamily: Fonts.bold, fontSize: 12.5 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: Radius.md - 2, paddingLeft: 11, paddingRight: 9, height: 38 },
  pillText: { fontFamily: Fonts.bold, fontSize: 13 },
  menu: { position: 'absolute', minWidth: 176, borderRadius: Radius.lg, borderWidth: 2.5, paddingVertical: 6, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  menuText: { fontFamily: Fonts.bold, fontSize: 14.5 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
});
