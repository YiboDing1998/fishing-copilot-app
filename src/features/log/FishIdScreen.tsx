import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { postsApi, type FishGuess } from '@/services/api/posts';
import { Radius, Spacing, useTheme } from '@/theme';
import { nice } from '../community/post-text';
import { uploadFile } from '@/services/upload-file';

/** Identify a fish: one photo, what it most likely is and what else it could be; nothing is kept (copilot/fish_id.py). */
export function FishIdScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [guess, setGuess] = useState<FishGuess | null>(null);
  const [error, setError] = useState('');

  const pick = async (fromCamera: boolean) => {
    if (fromCamera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setError(t('log.noCamera'));
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
    const r = fromCamera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    setPhoto(a);
    setGuess(null);
    setError('');
    try {
      setGuess(await postsApi.identify(await uploadFile(a)));
    } catch (err) {
      setError((err as Error).message);
      if (needsAccount(err)) showError(err);
    }
  };
  const again = () => {
    setPhoto(null);
    setGuess(null);
    setError('');
  };

  return (
    <Screen header={<NavHeader title={t('fishId.title')} />}>
      <View style={[styles.stage, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {photo ? (
          <>
            <Image source={photo.uri} style={StyleSheet.absoluteFill} contentFit="cover" />
            {!guess && !error ? (
              <View style={styles.busy}>
                <AppText variant="caption" style={styles.white}>
                  {t('log.looking')}
                </AppText>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.empty}>
            <Pressable
              onPress={() => void pick(true)}
              style={[styles.shutter, { borderColor: colors.accent }]}
              accessibilityRole="button"
              accessibilityLabel={t('log.takePhoto')}
            >
              <Camera size={30} color={colors.accentText} />
            </Pressable>
            <AppText tone="secondary">{t('fishId.snap')}</AppText>
            <Pressable onPress={() => void pick(false)} accessibilityRole="button">
              <AppText variant="caption" tone="accent">
                {t('fishId.fromAlbum')}
              </AppText>
            </Pressable>
          </View>
        )}
      </View>
      {error ? <AppText tone="bad">{error}</AppText> : null}
      {guess ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {guess.fish_visible && guess.species ? (
            <>
              <AppText variant="small" tone="secondary">
                {t('fishId.mostLikely')}
              </AppText>
              <AppText variant="h1">{nice(guess.species)}</AppText>
              {guess.confidence ? (
                <View style={[styles.bar, { backgroundColor: colors.surfaceRaised }]}>
                  <View style={[styles.fill, { width: `${Math.round(guess.confidence * 100)}%`, backgroundColor: colors.accent }]} />
                </View>
              ) : null}
              {guess.confidence ? (
                <AppText variant="small" tone="secondary">
                  {t('fishId.sure', { n: Math.round(guess.confidence * 100) })}
                </AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="h2">{t('fishId.noFish')}</AppText>
          )}
          {guess.alternatives?.length ? (
            <AppText variant="caption" tone="secondary">
              {t('fishId.couldBe')} {guess.alternatives.map(nice).join(' · ')}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {guess || error ? (
        <View style={styles.actions}>
          {guess?.fish_visible ? (
            <Button
              label={t('fishId.logIt')}
              onPress={() => router.replace({ pathname: '/log', params: { species: guess.species ?? '' } })}
              style={styles.flex}
            />
          ) : null}
          <Button variant="secondary" label={t('fishId.another')} onPress={again} style={styles.flex} />
        </View>
      ) : null}
      <AppText variant="tiny" tone="secondary">
        {t('fishId.note')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  white: { color: '#fff' },
  stage: { height: 320, borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  busy: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center' },
  card: { borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: 6 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
