import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { serverUrl } from '@/services/api/client';
import { hue } from '../community/post-text';

/** A round picture: the photo when there is one, else the first letter on a colour of its own. */
export function Avatar({ name, url, size = 32 }: { name: string; url?: string | null; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={serverUrl(url)} style={round} contentFit="cover" accessibilityIgnoresInvertColors />;
  return (
    <View style={[round, styles.letter, { backgroundColor: `hsl(${hue(name)}, 35%, 32%)` }]}>
      <Text style={[styles.text, { fontSize: Math.round(size * 0.42) }]}>{(name || '?').trim().slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  letter: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#fff', fontWeight: '700' },
});
