import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme';

/** Sun, two swells and a bobber on the line (the web app's empty-state art). */
export function HeroArt() {
  const { colors } = useTheme();
  return (
    <Svg width={220} height={120} viewBox="0 0 220 120" accessibilityElementsHidden>
      <Circle cx={160} cy={34} r={16} fill="#E9C46A" opacity={0.85} />
      <Path d="M0 78c18-8 36-8 55 0s37 8 55 0 37-8 55 0 37 8 55 0v42H0z" fill="#1D3B33" />
      <Path d="M0 92c18-8 36-8 55 0s37 8 55 0 37-8 55 0 37 8 55 0v28H0z" fill="#21483D" />
      <Path d="M60 12 C 90 20, 104 44, 108 74" stroke="#9FB3A8" strokeWidth={1.5} fill="none" strokeDasharray="3 4" />
      <Path d="M38 6 L60 12" stroke="#C9D7CF" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={108} cy={72} r={6} fill={colors.accent} />
      <Rect x={104} y={64} width={8} height={5} rx={2} fill="#F3F6F1" />
      <Path d="M96 80c8 3 16 3 24 0" stroke={colors.accent} strokeWidth={1.5} fill="none" opacity={0.7} />
    </Svg>
  );
}
