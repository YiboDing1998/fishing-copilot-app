import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { TextField } from '@/components/ui/text-field';
import { serverUrl } from '@/services/api/client';
import { peopleApi, type Profile } from '@/services/api/people';
import { queryClient } from '@/services/query';
import { Block, Fonts, Radius, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { profilePhoto } from './profile-photo';

const NAME_MAX = 24;
const BIO_MAX = 200;

/** Edit profile: picture, cover, name (shown on posts), a short bio. */
export function EditProfileScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [p, setP] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'avatar' | 'cover' | null>(null);

  const load = useCallback(() => {
    peopleApi.me().then(
      (me) => {
        setP(me);
        setName(me.name);
        setBio(me.bio);
        setError(null);
      },
      (err: Error) => setError(err.message),
    );
  }, []);
  useFocusEffect(load);

  // The same photo sheet as for posts and Echo, and the whole photo: the cover fills the Me page and the avatar is
  // drawn round from its middle, so there is no crop step (the system's crop is square only on iOS). What is sent is
  // a redrawn JPEG, not the photo file: see profilePhoto.
  const pick = async (kind: 'avatar' | 'cover') => {
    if (busy) return;
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (r.canceled) return;
      setBusy(kind);
      setP(await peopleApi.photo(kind, await profilePhoto(r.assets[0], kind)));
      // Me shows the new photo even when this page was left while it was still on its way.
      void queryClient.invalidateQueries({ queryKey: ['people', 'me'] });
    } catch (err) {
      Alert.alert(t('common.error'), (err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const save = async () => {
    setBusy('save');
    try {
      await peopleApi.edit({ name: name.trim(), bio: bio.trim() });
      void queryClient.invalidateQueries({ queryKey: ['people', 'me'] });
      router.back();
    } catch (err) {
      Alert.alert(t('common.error'), (err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen header={<NavHeader title={t('people.editProfile')} />}>
      {!p ? error ? <ErrorView message={error} onRetry={load} /> : <LoadingView /> : null}
      {p ? (
        <>
          <Pressable
            onPress={() => void pick('cover')}
            style={[styles.cover, { backgroundColor: colors.surface }]}
            accessibilityRole="button"
            accessibilityLabel={t('people.changeCover')}
          >
            {p.cover ? <Image source={serverUrl(p.cover)} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            <View style={styles.coverHint}>
              <Camera size={16} color="#fff" />
              <AppText variant="small" style={styles.white}>
                {busy === 'cover' ? t('people.uploading') : t('people.changeCover')}
              </AppText>
            </View>
          </Pressable>
          <Pressable onPress={() => void pick('avatar')} style={styles.face} accessibilityRole="button" accessibilityLabel={t('people.changeAvatar')}>
            <Avatar name={name || p.name} url={p.avatar} size={84} />
            <View style={[styles.cam, { borderColor: colors.background }]}>
              <Camera size={15} color={Block.ink} />
            </View>
          </Pressable>
          {busy === 'avatar' ? (
            <AppText variant="small" tone="secondary" style={styles.center}>
              {t('people.uploading')}
            </AppText>
          ) : null}
          <TextField label={t('people.name')} value={name} onChangeText={setName} maxLength={NAME_MAX} />
          <AppText variant="tiny" tone="secondary">
            {t('people.nameNote')}
          </AppText>
          <TextField
            label={t('people.bio')}
            value={bio}
            onChangeText={setBio}
            maxLength={BIO_MAX}
            multiline
            placeholder={t('people.bioPh')}
            style={styles.bio}
          />
          <AppText variant="tiny" tone="secondary" style={styles.right}>
            {bio.length}/{BIO_MAX}
          </AppText>
          <Button label={t('common.save')} onPress={() => void save()} loading={busy === 'save'} disabled={!name.trim()} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cover: { height: 116, borderRadius: Radius.xl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  coverHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Block.ink,
    borderRadius: Radius.md - 2,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  white: { color: '#FFFFFF', fontFamily: Fonts.bold },
  face: { alignSelf: 'center', marginTop: -50 },
  cam: { position: 'absolute', right: -4, bottom: -2, width: 32, height: 32, borderRadius: 11, borderWidth: 2.5, backgroundColor: Block.lime, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  bio: { minHeight: 80, textAlignVertical: 'top' },
});
