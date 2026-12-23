import React from 'react';
import { Platform, Pressable, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { RectangleHorizontal, RectangleVertical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

/** Turns the page sideways, or upright again. A browser window has no orientation to turn, so the web has no button. */
export function TurnButton({ turn, style }: { turn: (sideways: boolean) => void; style: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const sideways = width > height;
  if (Platform.OS === 'web') return null;
  return (
    <Pressable onPress={() => turn(!sideways)} style={style} accessibilityRole="button" accessibilityLabel={t(sideways ? 'pond.upright' : 'pond.sideways')}>
      {sideways ? <RectangleVertical color="#fff" size={20} /> : <RectangleHorizontal color="#fff" size={20} />}
    </Pressable>
  );
}
