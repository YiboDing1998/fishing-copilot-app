import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { Skin, useTheme } from '@/theme';

/** Rows of small waves, where a post has no photo (the web app's .pd-media.none). */
export function WaterFill() {
  const { colors } = useTheme();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <Pattern id="waves" width={160} height={60} patternUnits="userSpaceOnUse">
          <Path d="M0 30 Q20 18 40 30 T80 30 T120 30 T160 30" fill="none" stroke={Skin.peri} strokeWidth={1.5} />
          <Path d="M0 46 Q20 34 40 46 T80 46 T120 46 T160 46" fill="none" stroke={Skin.line} strokeWidth={1.5} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={colors.surfaceRaised} />
      <Rect width="100%" height="100%" fill="url(#waves)" />
    </Svg>
  );
}
