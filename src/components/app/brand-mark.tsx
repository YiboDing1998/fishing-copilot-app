import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { Block } from '@/theme';

/** The ◈ diamond of the web app on the look's lime block, drawn so it is crisp at any size. */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Rect x={1} y={1} width={22} height={22} rx={6.5} fill={Block.lime} stroke={Block.ink} strokeWidth={1.5} />
      <Path d="M12 5 19 12 12 19 5 12Z" fill="none" stroke={Block.ink} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d="M12 9.2 14.8 12 12 14.8 9.2 12Z" fill={Block.ink} />
    </Svg>
  );
}
