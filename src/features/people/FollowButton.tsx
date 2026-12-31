import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { peopleApi } from '@/services/api/people';
import { queryClient } from '@/services/query';
import { Fonts, Radius, useTheme } from '@/theme';

/** Follow / Following, on posts, profiles and lists. */
export function FollowButton({
  handle,
  followed,
  onChange,
  wide,
}: {
  handle: string;
  followed?: boolean;
  onChange?: (r: { following: boolean; followers: number }) => void;
  /** Fills its row, as on a profile. */
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [on, setOn] = useState(!!followed);
  // The page loaded again (followed on their profile, then back to the post): the button shows that, not what it
  // began with, or the next tap would unfollow.
  const [from, setFrom] = useState(followed);
  if (from !== followed) {
    setFrom(followed);
    setOn(!!followed);
  }
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    try {
      const r = await peopleApi.follow(handle);
      setOn(r.following);
      onChange?.(r);
      // Their posts belong in Following from now on (or no longer), and my own counts changed.
      void queryClient.invalidateQueries({ queryKey: ['posts', 'feed', 'following'] });
      void queryClient.invalidateQueries({ queryKey: ['people'] });
    } catch (err) {
      Alert.alert(t('common.error'), (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      onPress={() => void press()}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[
        styles.btn,
        wide ? styles.wide : null,
        on ? { backgroundColor: colors.surface, borderColor: colors.border } : { backgroundColor: colors.primary, borderColor: colors.primary },
      ]}
    >
      <AppText style={[styles.label, { color: on ? colors.textSecondary : colors.onPrimary }]}>
        {t(on ? 'people.following' : 'people.follow')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { borderWidth: 1.5, borderRadius: Radius.md - 2, paddingHorizontal: 14, minHeight: 34, justifyContent: 'center' },
  wide: { flex: 1, alignItems: 'center', minHeight: 44, borderRadius: Radius.md },
  label: { fontFamily: Fonts.bold, fontSize: 13.5 },
});
