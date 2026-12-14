import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
import { Radius, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { dialog } from '@/components/ui/dialog';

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

  const pick = async (kind: 'avatar' | 'cover') => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: kind === 'avatar' ? [1, 1] : [3, 1],
      quality: 0.85,
    });
    const a = r.canceled ? null : r.assets[0];
    if (!a) return;
    setBusy(kind);
    try {
      setP(await peopleApi.photo(kind, { uri: a.uri, name: a.fileName ?? `${kind}.jpg`, type: a.mimeType ?? 'image/jpeg' }));
    } catch (err) {
      dialog(t('common.error'), (err as Error).message);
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
      dialog(t('common.error'), (err as Error).message);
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
            style={[styles.cover, { backgroundColor: colors.surfaceRaised }]}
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
            <View style={[styles.cam, { backgroundColor: colors.accent, borderColor: colors.background }]}>
              <Camera size={14} color={colors.onAccent} />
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
  cover: { height: 110, borderRadius: Radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  coverHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  white: { color: '#fff' },
  face: { alignSelf: 'center', marginTop: -50 },
  cam: { position: 'absolute', right: 0, bottom: 0, width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  right: { textAlign: 'right' },
  bio: { minHeight: 80, textAlignVertical: 'top' },
});
