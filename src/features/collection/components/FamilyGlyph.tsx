import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { FAMILY_GLYPHS } from '../data/art.generated';

/** The family's white glyph in a colored disc (card corner, type filters). */
export function FamilyGlyph({ family, color, size = 26 }: { family: string; color: string; size?: number }) {
  const glyph = FAMILY_GLYPHS[family];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.7)',
      }}
    >
      {glyph ? <SvgXml xml={`<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${glyph}</svg>`} width={size * 0.62} height={size * 0.62} /> : null}
    </View>
  );
}
