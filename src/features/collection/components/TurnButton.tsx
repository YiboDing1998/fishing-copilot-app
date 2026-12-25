import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { RectangleHorizontal, RectangleVertical } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ToolButton } from '@/components/ui/tool-button';
import { useTheme } from '@/theme';

/** Turns the page sideways, or upright again. A browser window has no orientation to turn, so the web has no button. */
export function TurnButton({ turn }: { turn: (sideways: boolean) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const sideways = width > height;
  if (Platform.OS === 'web') return null;
  return (
    <ToolButton label={t(sideways ? 'pond.upright' : 'pond.sideways')} onPress={() => turn(!sideways)}>
      {sideways ? <RectangleVertical color={colors.text} size={21} /> : <RectangleHorizontal color={colors.text} size={21} />}
    </ToolButton>
  );
}
