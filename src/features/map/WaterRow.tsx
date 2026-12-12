import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Droplets } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import type { WaterCard } from '@/services/api/map';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Radius, Spacing, useTheme } from '@/theme';
import { distanceLabel, waterTone } from './tone';

/** A water in the list under the map: cover, name, kind and county, catches, top species, bite or advisory. */
export function WaterRow({ water, selected, onPress }: { water: WaterCard; selected?: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const unit = useResearchPrefs((s) => (s.tempUnit === 'F' ? 'mi' : 'km'));
  const distance = distanceLabel(water.distance_m, unit);
  const tone = waterTone(water);
  const status = water.advisory_level
    ? t(`map.advisory.${water.advisory_level}`)
    : water.bite_score != null
      ? t('map.bite', { score: water.bite_score })
      : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={water.name}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: selected ? colors.accent : colors.border }]}
    >
      <View style={[styles.cover, { backgroundColor: colors.surfaceRaised }]}>
        {water.cover_url ? <Image source={water.cover_url} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Droplets size={22} color={colors.textSecondary} />}
      </View>
      <View style={styles.body}>
        <AppText variant="h3" numberOfLines={1}>
          {water.name}
        </AppText>
        <AppText variant="small" tone="secondary" numberOfLines={1}>
          {[t(`map.kind.${water.kind}`), water.county ? `${water.county}, ${water.state}` : water.state, distance].filter(Boolean).join(' · ')}
        </AppText>
        <AppText variant="small" numberOfLines={1}>
          {t('map.catches', { count: water.catches_count })}
          {water.new_catches_7d ? ` · ${t('map.new7d', { count: water.new_catches_7d })}` : ''}
          {water.top_species.length ? ` · ${water.top_species.map((s) => s.name).join(', ')}` : ''}
        </AppText>
      </View>
      {status ? <Badge label={status} tone={tone} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, padding: Spacing.sm + 2, borderRadius: Radius.lg, borderWidth: 1 },
  cover: { width: 56, height: 56, borderRadius: Radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
});
