import React from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme';

/** The ◈ diamond of the web app, drawn so it is crisp at any size. */
export function BrandMark({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    // Hidden from screen readers on the View: Svg hands its props to the DOM <svg> on the web, which warns on this one.
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 1.5 22.5 12 12 22.5 1.5 12Z" fill="none" stroke={colors.accent} strokeWidth={1.2} />
        <Path d="M12 5 19 12 12 19 5 12Z" fill={colors.accent} />
      </Svg>
    </View>
  );
}
