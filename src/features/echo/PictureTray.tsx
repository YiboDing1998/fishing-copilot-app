import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { RotateCw, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { Picture } from './usePictures';

type Props = { pictures: Picture[]; onRemove: (uri: string) => void; onRetry: (p: Picture) => void };

/** The pictures waiting over the composer's box: uploading, failed (tap to try again) or ready, each with a ×. */
export function PictureTray({ pictures, onRemove, onRetry }: Props) {
  const { t } = useTranslation();
  if (!pictures.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tray} keyboardShouldPersistTaps="handled">
      {pictures.map((p) => (
        <View key={p.uri}>
          <Image source={p.uri} style={styles.thumb} contentFit="cover" />
          {p.error ? (
            <Pressable onPress={() => onRetry(p)} accessibilityRole="button" accessibilityLabel={t('common.retry')} style={styles.over}>
              <RotateCw size={20} color="#F3D89A" />
            </Pressable>
          ) : !p.id ? (
            <View style={styles.over}>
              <ActivityIndicator color="#fff" />
            </View>
          ) : null}
          <Pressable onPress={() => onRemove(p.uri)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('echo.removePicture')} style={styles.x}>
            <X size={13} color="#fff" strokeWidth={2.6} />
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tray: { gap: 8, paddingHorizontal: 2, paddingTop: 4, paddingBottom: 8 },
  thumb: { width: 64, height: 64, borderRadius: 10 },
  over: { ...StyleSheet.absoluteFill, borderRadius: 10, backgroundColor: '#0009', alignItems: 'center', justifyContent: 'center' },
  x: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#000B',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
