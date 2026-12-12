import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import type { CardEvent } from '@/services/api/collection';
import { Rarity, Radius, Spacing, useTheme } from '@/theme';
import { bi } from './bi';
import { useCollectionStore } from './collectionStore';
import { CardModal } from './components/CardModal';
import { FamilyGlyph } from './components/FamilyGlyph';
import { FishCard } from './components/FishCard';
import { LogCatchSheet } from './components/LogCatchSheet';
import { COLLECTOR_TITLES, PHOTO_CREDITS } from './data/species-art';
import { collectorTitle } from './titles';

type Own = 'all' | 'have' | 'miss';

export function CardsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { collection, species, error, load, loadCards } = useCollectionStore();
  const [own, setOwn] = useState<Own>('all');
  const [family, setFamily] = useState('all');
  const [open, setOpen] = useState<number | null>(null);
  const [logging, setLogging] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  useEffect(() => {
    if (!collection) void load();
  }, [collection, load]);

  const cards = useMemo(() => collection?.cards ?? [], [collection]);
  const owned = cards.filter((c) => c.owned).length;
  const families = useMemo(() => {
    const seen = new Map<string, { code: string; name: string; color: string }>();
    cards.forEach((c) => seen.set(c.species.family.code, c.species.family));
    return [...seen.values()];
  }, [cards]);
  const visible = cards.filter((c) => (own === 'all' || (own === 'have') === c.owned) && (family === 'all' || c.species.family.code === family));
  const title = collectorTitle(owned);
  const cardWidth = (width - Spacing.md * 2 - Spacing.sm) / 2;

  const saved = async (code: string, event: CardEvent) => {
    setLogging(false);
    await loadCards();
    const all = useCollectionStore.getState().collection?.cards ?? [];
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
    if (at >= 0) setOpen(at);
  };

  return (
    <Screen
      header={
        <NavHeader
          title={t('cards.title')}
          right={<Button small label={t('logCatch.title')} icon={<Plus size={16} color={colors.onAccent} />} onPress={() => setLogging(true)} />}
        />
      }
      onRefresh={load}
    >
      {error && !collection ? <ErrorView message={error} onRetry={load} /> : null}
      {!collection && !error ? <LoadingView /> : null}
      {collection ? (
        <>
          <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.heroTop}>
              <View style={styles.flex}>
                <AppText variant="kicker" tone="accent">
                  LV.{title.level} · {t('cards.collectorTitle')}
                </AppText>
                <AppText variant="h1">{bi(title.name)}</AppText>
              </View>
              <View style={styles.count}>
                <AppText variant="display">
                  {owned}
                  <AppText tone="secondary">/{cards.length}</AppText>
                </AppText>
                <AppText variant="small" tone="secondary">
                  {t('cards.collectedPct', { pct: cards.length ? Math.round((owned / cards.length) * 100) : 0 })}
                </AppText>
              </View>
            </View>
            <View style={styles.ladder}>
              {COLLECTOR_TITLES.map((_, k) => (
                <View
                  key={k}
                  style={[
                    styles.rung,
                    { backgroundColor: k < title.level ? colors.accent : colors.surfaceRaised, opacity: k === title.level - 1 ? 1 : k < title.level ? 0.6 : 1 },
                  ]}
                />
              ))}
            </View>
            <AppText variant="small" tone="secondary">
              {title.next ? t('cards.nextTitle', { left: title.next.left, name: bi(title.next.name) }) : t('cards.topTitle')}
            </AppText>
            <View style={styles.tiers}>
              {collection.summary.by_rarity.map((r) => (
                <View key={r.rarity} style={styles.tier}>
                  <AppText variant="tiny" style={{ color: Rarity[r.rarity], fontWeight: '900' }}>
                    {r.rarity}
                  </AppText>
                  <AppText variant="h3">
                    {r.owned}
                    <AppText variant="small" tone="secondary">
                      /{r.total}
                    </AppText>
                  </AppText>
                  <View style={[styles.tierBar, { backgroundColor: colors.surfaceRaised }]}>
                    <View style={{ width: `${r.total ? (r.owned / r.total) * 100 : 0}%`, height: '100%', backgroundColor: Rarity[r.rarity] }} />
                  </View>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.wrap}>
            {(['all', 'have', 'miss'] as const).map((k) => (
              <Chip
                key={k}
                label={t(`cards.own.${k}`)}
                count={k === 'all' ? cards.length : k === 'have' ? owned : cards.length - owned}
                selected={own === k}
                onPress={() => setOwn(k)}
              />
            ))}
          </View>
          <View style={styles.wrap}>
            <Chip label={t('cards.allFamilies')} selected={family === 'all'} onPress={() => setFamily('all')} />
            {families.map((f) => (
              <Chip
                key={f.code}
                label={f.name}
                selected={family === f.code}
                onPress={() => setFamily(f.code)}
                icon={<FamilyGlyph family={f.code} color={f.color} size={20} />}
              />
            ))}
          </View>

          {visible.length ? (
            <View style={styles.grid}>
              {visible.map((c) => (
                <Pressable
                  key={c.species.code}
                  onPress={() => {
                    setBanner(null);
                    setOpen(cards.indexOf(c));
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={c.species.name}
                  style={{ opacity: c.owned ? 1 : 0.85 }}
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

const styles = StyleSheet.create({
  hero: { borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm + 2 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1, gap: 2 },
  count: { alignItems: 'flex-end' },
  ladder: { flexDirection: 'row', gap: 4 },
  rung: { flex: 1, height: 5, borderRadius: 3 },
  tiers: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  tier: { flex: 1, gap: 2 },
  tierBar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
