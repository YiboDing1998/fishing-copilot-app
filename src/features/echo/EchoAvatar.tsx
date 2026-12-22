import React from 'react';
import { Image } from 'expo-image';

/** Echo's face: a seal in a green bucket hat with a fish in its mouth. The 288 px picture covers the largest use (72 pt at 3x). */
export function EchoAvatar({ size }: { size: number }) {
  return (
    <Image
      source={require('../../../assets/echo.webp')}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
