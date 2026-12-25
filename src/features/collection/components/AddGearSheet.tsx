import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Sheet } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { GEAR_KINDS, GEAR_TIERS, gearApi, groupOf, WALL_SIZE, type GearItem, type GearKind, type GearTier } from '@/services/api/gear';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { bi } from '../bi';
import { GEAR_BRANDS, type GearBrand } from '../data/gear-catalog';
import { GEAR_TIER_NAMES } from '../data/species-art';

const SEARCH_LIMIT = 12;

/**
 * "Add gear": pick the kind, then the brand (wordmark tiles, or search a brand or series), then its series; anything
 * not listed is typed by hand ("other brand", or "not listed" under a brand). Then the size and how often it is used.
 * Trip plans can use what is on the wall. With `onto`, the gear is for that wall (Jimmy 2026-12-23: pick a wall, then
 * the plus adds to it): the sheet says which, and says so when that wall's row for the kind is full instead of letting
 * the gear go to another wall. Without it the server hangs it on the first wall with room.
 */
export function AddGearSheet({
  visible,
  onClose,
  onSaved,
  onto,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  onto?: { wall: number; items: GearItem[] };
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [kind, setKind] = useState<GearKind>('rod');
  const [tier, setTier] = useState<GearTier>('main');
  const [query, setQuery] = useState('');
  /** null = still choosing; 'other' = a brand typed by hand. */
  const [brand, setBrand] = useState<GearBrand | 'other' | null>(null);
  const [series, setSeries] = useState<string | null>(null);
  const [typing, setTyping] = useState(false); // the model is typed by hand under a listed brand
  const [name, setName] = useState('');
  const [brandText, setBrandText] = useState('');
  const [spec, setSpec] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A fresh form each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      pickBrand(null);
      setQuery('');
      setSpec('');
    }
  }

  function pickBrand(next: GearBrand | 'other' | null, nextSeries: string | null = null) {
    setBrand(next);
    setSeries(nextSeries);
    setTyping(false);
    setName('');
    setBrandText('');
    setError(null);
  }

  const brands = GEAR_BRANDS.filter((b) => b.series[kind]?.length);
  const manual = brand === 'other' || !brands.length; // accessories have no list
  const q = query.trim().toLowerCase();
  const hits = q
    ? brands
        .flatMap((b) => (b.series[kind] ?? []).map((s) => ({ b, s })))
        .filter(({ b, s }) => `${b.name} ${s}`.toLowerCase().includes(q))
        .slice(0, SEARCH_LIMIT)
    : [];
  const finalName = series ?? name.trim();
  const ready = !!finalName && (brand !== null || manual);
  const full = !!onto && onto.items.filter((g) => g.wall === onto.wall && groupOf(g.kind) === groupOf(kind)).length >= WALL_SIZE[groupOf(kind)];

  const save = async () => {
    if (!finalName) {
      setError(t('gear.errName'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const listed = brand && brand !== 'other' && !manual ? brand.name : null;
      await gearApi.add({
        kind,
        tier,
        name: finalName,
        brand: listed ?? (brandText.trim() || null),
        model: series,
        spec: spec.trim() || null,
        wall: onto?.wall,
      });
      onSaved();
    } catch (err) {
      const message = (err as Error).message;
      setError(t(message, { defaultValue: message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      title={onto ? t('gear.addTo', { n: onto.wall + 1 }) : t('gear.add')}
      onClose={onClose}
      footer={<Button label={t('gear.hang')} onPress={save} loading={busy} disabled={!ready || full} />}
    >
      <AppText variant="caption" tone="secondary">
        {t('gear.kindLabel')}
      </AppText>
      <View style={styles.wrap}>
        {GEAR_KINDS.map((k) => (
          <Chip
            key={k}
            label={t(`gear.kind.${k}`)}
            selected={kind === k}
            onPress={() => {
              setKind(k);
              pickBrand(null);
            }}
          />
        ))}
      </View>

      {brand === null && !manual ? (
        <>
          <TextField value={query} onChangeText={setQuery} placeholder={t('gear.search')} autoCorrect={false} maxLength={40} />
          {q ? (
            <View style={styles.list}>
              {hits.map(({ b, s }) => (
                <Pressable
                  key={`${b.name}/${s}`}
                  onPress={() => pickBrand(b, s)}
                  style={[styles.hit, { backgroundColor: colors.surface }]}
                  accessibilityRole="button"
                >
                  <View style={styles.mark}>
                    <Wordmark brand={b} size={13} />
                  </View>
                  <AppText variant="body">{s}</AppText>
                </Pressable>
              ))}
              <Pressable onPress={() => pickBrand('other')} style={[styles.hit, { backgroundColor: colors.surface }]} accessibilityRole="button">
                <AppText tone="secondary">{hits.length ? t('gear.otherBrand') : t('gear.noMatch')}</AppText>
              </Pressable>
            </View>
          ) : (
            <>
              <AppText variant="caption" tone="secondary">
                {t('gear.pickBrand')}
              </AppText>
              <View style={styles.grid}>
                {brands.map((b) => (
                  <Pressable key={b.name} onPress={() => pickBrand(b)} style={styles.tile} accessibilityRole="button" accessibilityLabel={b.name}>
                    <Wordmark brand={b} size={15} />
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => pickBrand('other')}
                  style={[styles.tile, styles.other, { backgroundColor: colors.surface, borderColor: colors.text }]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.otherText, { color: colors.text }]}>{t('gear.otherBrand')}</Text>
                </Pressable>
              </View>
            </>
          )}
        </>
      ) : null}

      {brand && brand !== 'other' && !manual ? (
        <>
          <View style={styles.head}>
            <View style={styles.tileSmall}>
              <Wordmark brand={brand} size={14} />
            </View>
            <Pressable onPress={() => pickBrand(null)} hitSlop={8} accessibilityRole="button">
              <AppText variant="body" tone="accent">
                {t('gear.changeBrand')}
              </AppText>
            </Pressable>
          </View>
          <AppText variant="caption" tone="secondary">
            {t('gear.pickSeries')}
          </AppText>
          <View style={styles.wrap}>
            {(brand.series[kind] ?? []).map((s) => (
              <Chip
                key={s}
                label={s}
                selected={series === s}
                onPress={() => {
                  setSeries(s);
                  setTyping(false);
                }}
              />
            ))}
            <Chip
              label={t('gear.notListed')}
              selected={typing}
              onPress={() => {
                setSeries(null);
                setTyping(true);
              }}
            />
          </View>
          {typing ? <TextField label={t('gear.model')} value={name} onChangeText={setName} placeholder={t(`gear.namePh.${kind}`)} maxLength={80} /> : null}
        </>
      ) : null}

      {manual ? (
        <>
          {brands.length ? (
            <View style={styles.head}>
              <AppText variant="h3">{t('gear.otherBrand')}</AppText>
              <Pressable onPress={() => pickBrand(null)} hitSlop={8} accessibilityRole="button">
                <AppText variant="body" tone="accent">
                  {t('gear.changeBrand')}
                </AppText>
              </Pressable>
            </View>
          ) : null}
          <View style={styles.row}>
            <TextField label={t('gear.brand')} value={brandText} onChangeText={setBrandText} placeholder="Fenwick" maxLength={40} />
            <TextField label={t('gear.name')} value={name} onChangeText={setName} placeholder={t(`gear.namePh.${kind}`)} maxLength={80} />
          </View>
        </>
      ) : null}

      {ready ? (
        <>
          <TextField label={t('gear.spec')} value={spec} onChangeText={setSpec} placeholder={t('gear.specPh')} maxLength={80} />
          <AppText variant="caption" tone="secondary">
            {t('gear.tierLabel')}
          </AppText>
          <View style={styles.wrap}>
            {GEAR_TIERS.map((k) => (
              <Chip key={k} label={bi(GEAR_TIER_NAMES[k])} selected={tier === k} onPress={() => setTier(k)} />
            ))}
          </View>
        </>
      ) : null}
      {full && onto ? <AppText tone="bad">{t('gear.wallFull', { n: onto.wall + 1, kind: t(`gear.kind.${kind}`) })}</AppText> : null}
      {error ? <AppText tone="bad">{error}</AppText> : null}
    </Sheet>
  );
}

/** A brand's name as a text wordmark in its color (no logos). */
function Wordmark({ brand, size }: { brand: GearBrand; size: number }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: brand.color, fontSize: size, fontFamily: Fonts.black, fontStyle: brand.italic ? 'italic' : 'normal' }}>
      {brand.name.toUpperCase()}
    </Text>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  // Wordmark tiles are ink blocks in both themes so every brand colour reads.
  tile: {
    flexBasis: '31%',
    flexGrow: 1,
    height: 54,
    borderRadius: Radius.md,
    backgroundColor: Block.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  tileSmall: { height: 42, borderRadius: Radius.md - 2, backgroundColor: Block.ink, justifyContent: 'center', paddingHorizontal: 14 },
  mark: { height: 30, maxWidth: 130, borderRadius: Radius.sm - 2, backgroundColor: Block.ink, justifyContent: 'center', paddingHorizontal: 10 },
  other: { borderWidth: 2, borderStyle: 'dashed' },
  otherText: { fontSize: 13.5, fontFamily: Fonts.bold },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  list: { gap: 6 },
  hit: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, paddingHorizontal: 12, minHeight: 52, borderRadius: Radius.lg - 2 },
});
