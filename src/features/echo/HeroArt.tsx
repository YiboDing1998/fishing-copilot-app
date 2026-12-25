import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Block, useTheme } from '@/theme';

/** Sun, two swells and a bobber on the line (the web app's empty-state art), drawn flat in the look's blocks. */
export function HeroArt() {
  const { colors } = useTheme();
  return (
    <Svg width={220} height={120} viewBox="0 0 220 120" accessibilityElementsHidden>
      <Circle cx={160} cy={34} r={16} fill={Block.lime} stroke={colors.text} strokeWidth={2.5} />
      <Path d="M0 78c18-8 36-8 55 0s37 8 55 0 37-8 55 0 37 8 55 0v42H0z" fill={Block.peri} />
      <Path d="M0 92c18-8 36-8 55 0s37 8 55 0 37-8 55 0 37 8 55 0v28H0z" fill={Block.cobalt} />
      <Path d="M60 12 C 90 20, 104 44, 108 74" stroke={colors.text} strokeWidth={1.6} fill="none" strokeDasharray="3 4" />
      <Path d="M38 6 L60 12" stroke={colors.text} strokeWidth={3.5} strokeLinecap="round" />
      <Circle cx={108} cy={72} r={6.5} fill={Block.coral} stroke={Block.ink} strokeWidth={2} />
      <Rect x={104} y={63} width={8} height={5} rx={2} fill="#FFFFFF" stroke={Block.ink} strokeWidth={1.5} />
      <Path d="M94 82c9 3 19 3 28 0" stroke="#FFFFFF" strokeWidth={1.8} fill="none" strokeLinecap="round" />
    </Svg>
  );
}
