import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/** Stand-in fish shape for species whose cut-out photo is not made yet. */
export function FishSilhouette({ width, color = 'rgba(255,255,255,0.22)' }: { width: number; color?: string }) {
  return (
    <Svg width={width} height={width * 0.42} viewBox="0 0 100 42">
      <Path d="M4 21c10-14 34-20 56-14 8 2 14 6 20 11l14-10-4 13 4 13-14-10c-6 5-12 9-20 11-22 6-46 0-56-14z" fill={color} />
      <Circle cx={22} cy={18} r={2.2} fill="rgba(0,0,0,0.35)" />
    </Svg>
  );
}
