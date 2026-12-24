import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { FormInput } from '@/components/ui/form-input';
import { LimeButton } from '@/components/ui/lime-button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { uploadFile } from '@/services/upload-file';
import { peopleApi, type Profile } from '@/services/api/people';
import { queryClient } from '@/services/query';
import { Skin, useTheme, round } from '@/theme';
import { Avatar } from '../people/Avatar';
import { ProfileButton } from '../people/ProfileHead';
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
      setP(await peopleApi.photo(kind, await uploadFile(a)));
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
    <Screen
      header={
        <NavHeader
          line
          title={t('people.editProfile')}
          right={<LimeButton pill label={t('common.save')} onPress={() => void save()} disabled={!name.trim() || !!busy} />}
        />
      }
      contentStyle={styles.page}
    >
      {!p ? error ? <ErrorView message={error} onRetry={load} /> : <LoadingView /> : null}
      {p ? (
        <>
          <Pressable onPress={() => void pick('cover')} style={styles.cover} accessibilityRole="button" accessibilityLabel={t('people.changeCover')}>
            {p.cover ? <Image source={serverUrl(p.cover)} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
            {busy === 'cover' || !p.cover ? <AppText style={styles.coverText}>{t(busy === 'cover' ? 'people.uploading' : 'people.tapCover')}</AppText> : null}
          </Pressable>
          <Pressable onPress={() => void pick('avatar')} style={styles.face} accessibilityRole="button" accessibilityLabel={t('people.changeAvatar')}>
            <View style={[styles.ring, { borderColor: colors.background }]}>
              <Avatar name={name || p.name} url={p.avatar} size={78} />
            </View>
            <View style={[styles.cam, { backgroundColor: colors.accent }]}>
              <Camera size={16} color={colors.onAccent} />
            </View>
          </Pressable>
          <View style={styles.pictures}>
            <ProfileButton label={t(busy === 'avatar' ? 'people.uploading' : 'people.changeAvatar')} onPress={() => void pick('avatar')} />
            <ProfileButton label={t('people.changeCover')} onPress={() => void pick('cover')} />
          </View>
          <View style={styles.field}>
            <AppText tone="secondary" style={styles.label}>
              {t('people.name')}
            </AppText>
            <FormInput value={name} onChangeText={setName} maxLength={NAME_MAX} accessibilityLabel={t('people.name')} />
          </View>
          <View style={styles.field}>
            <AppText tone="secondary" style={styles.label}>
              {t('people.bio')}
            </AppText>
            <FormInput
              value={bio}
              onChangeText={setBio}
              maxLength={BIO_MAX}
              multiline
              placeholder={t('people.bioPh')}
              accessibilityLabel={t('people.bio')}
              style={styles.bio}
            />
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 0, gap: 14 },
  cover: { height: 150, marginHorizontal: -16, backgroundColor: Skin.soft, alignItems: 'center', justifyContent: 'center' },
  coverText: { fontSize: 15, color: Skin.grey },
  face: { alignSelf: 'flex-start', marginTop: -56 },
  ring: { borderWidth: 3, borderRadius: round(999) },
  cam: { position: 'absolute', right: 0, bottom: 4, width: 28, height: 28, borderRadius: round(14), alignItems: 'center', justifyContent: 'center' },
  pictures: { flexDirection: 'row', gap: 10 },
  field: { gap: 6 },
  label: { fontSize: 13, lineHeight: 20 },
  bio: { minHeight: 116 },
});
