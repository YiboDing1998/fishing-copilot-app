import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { peopleApi } from '@/services/api/people';
import { Radius, useTheme } from '@/theme';
import { dialog } from '@/components/ui/dialog';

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
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    try {
      const r = await peopleApi.follow(handle);
      setOn(r.following);
      onChange?.(r);
    } catch (err) {
      dialog(t('common.error'), (err as Error).message);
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
      style={[styles.btn, wide ? styles.wide : null, on ? { borderColor: colors.border } : { backgroundColor: colors.accent, borderColor: colors.accent }]}
    >
      <AppText tone={on ? 'secondary' : 'onAccent'} style={[styles.label, wide ? styles.wideLabel : null]}>
        {t(on ? 'people.following' : 'people.follow')}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { borderWidth: 1.5, borderRadius: Radius.full, paddingHorizontal: 16, paddingVertical: 6 },
  wide: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  label: { fontSize: 14, lineHeight: 21, fontWeight: '700' },
  wideLabel: { fontSize: 15, lineHeight: 22 },
});
