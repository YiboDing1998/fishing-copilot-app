import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { postsApi, type FishGuess } from '@/services/api/posts';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { nice } from '../community/post-text';
import { asUpload } from './picked';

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
      setGuess(await postsApi.identify(asUpload(a)));
    } catch (err) {
      setError((err as Error).message);
    }
  };
  const again = () => {
    setPhoto(null);
    setGuess(null);
    setError('');
  };

  return (
    <Screen header={<NavHeader title={t('fishId.title')} />}>
      <View style={[styles.stage, { backgroundColor: colors.surface }]}>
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
              style={styles.shutter}
              accessibilityRole="button"
              accessibilityLabel={t('log.takePhoto')}
            >
              <Camera size={32} color={Block.ink} />
            </Pressable>
            <AppText tone="secondary">{t('fishId.snap')}</AppText>
            <Pressable onPress={() => void pick(false)} accessibilityRole="button">
              <AppText variant="body" tone="accent">
                {t('fishId.fromAlbum')}
              </AppText>
            </Pressable>
          </View>
        )}
      </View>
      {error ? <AppText tone="bad">{error}</AppText> : null}
      {guess ? (
        // The answer sits on the lime block when a fish was found; the type on it is ink in both themes.
        <View style={[styles.card, { backgroundColor: guess.fish_visible && guess.species ? Block.lime : colors.surface }]}>
          {guess.fish_visible && guess.species ? (
            <>
              <AppText variant="caption" style={styles.onBlock}>
                {t('fishId.mostLikely')}
              </AppText>
              <AppText variant="display" style={styles.ink}>
                {nice(guess.species)}
              </AppText>
              {guess.confidence ? (
                <View style={styles.bar}>
                  <View style={[styles.fill, { width: `${Math.round(guess.confidence * 100)}%` }]} />
                </View>
              ) : null}
              {guess.confidence ? (
                <AppText variant="small" style={styles.onBlock}>
                  {t('fishId.sure', { n: Math.round(guess.confidence * 100) })}
                </AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="h2">{t('fishId.noFish')}</AppText>
          )}
          {guess.alternatives?.length ? (
            <AppText variant="caption" tone="secondary" style={guess.fish_visible && guess.species ? styles.onBlock : undefined}>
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
  white: { color: '#FFFFFF' },
  ink: { color: Block.ink },
  onBlock: { color: Block.ink, fontFamily: Fonts.bold },
  stage: { height: 320, borderRadius: Radius.xxl, overflow: 'hidden' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  shutter: { width: 84, height: 84, borderRadius: Radius.xxl, borderWidth: 2.5, borderColor: Block.ink, backgroundColor: Block.lime, alignItems: 'center', justifyContent: 'center' },
  busy: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: Block.ink, alignItems: 'center' },
  card: { borderRadius: Radius.xl, padding: Spacing.md + 2, gap: 6 },
  bar: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: 'rgba(20,20,24,0.16)' },
  fill: { height: 10, borderRadius: 5, backgroundColor: Block.ink },
  actions: { flexDirection: 'row', gap: Spacing.sm },
});
