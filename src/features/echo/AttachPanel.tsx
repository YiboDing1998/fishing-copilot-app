import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Backpack, Camera, Image as Album, MapPin, Newspaper, NotebookText } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Radius, Spacing, useTheme } from '@/theme';

export type AttachChoice = 'album' | 'camera' | 'plan' | 'gear' | 'post' | 'place';

const CHOICES = [
  { key: 'album', icon: Album },
  { key: 'camera', icon: Camera },
  { key: 'plan', icon: NotebookText },
  { key: 'gear', icon: Backpack },
  { key: 'post', icon: Newspaper },
  { key: 'place', icon: MapPin },
] as const;
const TILE = 60;
const LABEL = 18;
const ROW = TILE + 6 + LABEL;
const HEIGHT = Spacing.md + ROW * 2 + Spacing.md;
export const PANEL_MS = 220;

/** What the ＋ of Echo's composer opens under it: the things a message can carry. */
export function AttachPanel({ open, onPick }: { open: boolean; onPick: (choice: AttachChoice) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const height = useSharedValue(0);
  useEffect(() => {
    height.set(withTiming(open ? HEIGHT : 0, { duration: PANEL_MS }));
  }, [open, height]);
  const grow = useAnimatedStyle(() => ({ height: height.get() }));
  return (
    <Animated.View style={[styles.clip, grow]} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
      <View style={styles.grid}>
        {CHOICES.map(({ key, icon: Icon }) => (
          <Pressable
            key={key}
            onPress={() => onPick(key)}
            accessibilityRole="button"
            accessibilityLabel={t(`attach.${key}`)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View style={[styles.tile, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
              <Icon size={24} color={colors.accentText} />
            </View>
            <AppText variant="small" tone="secondary" style={styles.label}>
              {t(`attach.${key}`)}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.md, paddingTop: Spacing.md, paddingHorizontal: Spacing.md },
  item: { width: '25%', height: ROW, alignItems: 'center', gap: 6 },
  tile: { width: TILE, height: TILE, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  label: { lineHeight: LABEL },
  pressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
});
