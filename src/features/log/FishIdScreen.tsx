import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { needsAccount, showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { LimeButton } from '@/components/ui/lime-button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { postsApi, type FishGuess } from '@/services/api/posts';
import { useTheme } from '@/theme';
import { nice } from '../community/post-text';
import { uploadFile } from '@/services/upload-file';
import { PhotoStage } from './PhotoStage';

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
    <Screen header={<NavHeader line title={t('fishId.title')} />}>
      <PhotoStage
        busy={photo && !guess && !error ? t('log.looking') : ''}
        hint={t('fishId.snap')}
        album={t('fishId.fromAlbum')}
        onPick={(camera) => void pick(camera)}
      >
        {photo ? <Image source={photo.uri} style={styles.photo} contentFit="contain" /> : null}
      </PhotoStage>
      {error ? (
        <>
          <AppText style={{ color: colors.badText }}>{error}</AppText>
          <Another onPress={again} />
        </>
      ) : null}
      {guess ? (
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {guess.fish_visible && guess.species ? (
            <>
              <AppText tone="secondary" style={styles.small}>
                {t('fishId.mostLikely')}
              </AppText>
              <AppText style={styles.name}>{nice(guess.species)}</AppText>
              {guess.confidence ? (
                <>
                  <AppText tone="secondary" style={styles.sure}>
                    {t('fishId.sure', { n: Math.round(guess.confidence * 100) })}
                  </AppText>
                  <View style={[styles.bar, { backgroundColor: colors.surfaceRaised }]}>
                    <View style={[styles.fill, { width: `${Math.round(guess.confidence * 100)}%`, backgroundColor: colors.accent }]} />
                  </View>
                </>
              ) : null}
            </>
          ) : (
            <AppText style={styles.name}>{t('fishId.noFish')}</AppText>
          )}
          {guess.alternatives?.length ? (
            <View style={styles.alt}>
              <AppText tone="secondary" style={[styles.small, styles.full]}>
                {t('fishId.couldBe')}
              </AppText>
              {guess.alternatives.map((a) => (
                <View key={a} style={[styles.other, { borderColor: colors.border }]}>
                  <AppText style={styles.otherText}>{nice(a)}</AppText>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.actions}>
            {guess.fish_visible ? (
              <LimeButton label={t('fishId.logIt')} onPress={() => router.replace({ pathname: '/log', params: { species: guess.species ?? '' } })} />
            ) : null}
            <Another onPress={again} />
          </View>
          <AppText tone="secondary" style={styles.small}>
            {t('fishId.note')}
          </AppText>
        </View>
      ) : null}
    </Screen>
  );
}

/** Start over with another photo (.ec-btn). */
function Another({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.another, { borderColor: colors.fieldBorder }]}>
      <AppText style={styles.anotherText}>{t('fishId.another')}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  photo: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  card: { borderRadius: 16, padding: 16, gap: 8 },
  small: { fontSize: 12.5, lineHeight: 19 },
  name: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  sure: { fontSize: 13, lineHeight: 20 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  alt: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  full: { width: '100%' },
  other: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  otherText: { fontSize: 13.5, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 8 },
  another: { minHeight: 36, justifyContent: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 14 },
  anotherText: { fontSize: 13, fontWeight: '600' },
});
