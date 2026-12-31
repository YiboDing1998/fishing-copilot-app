import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';

// How many open pages turn with the phone. From the pond into the garage the garage may come into view before the
// pond has left: the pond's leaving must not lock the screen upright under the garage.
let free = 0;

/**
 * While the page that calls this is open it turns with the phone; leaving the last such page puts the app upright again.
 * Returns `turn`, for the page's own button: it holds the screen sideways or upright however the phone is held
 * (a phone with its rotation lock on never turns by itself).
 */
export function useFreeRotation() {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      free += 1;
      void ScreenOrientation.unlockAsync();
      return () => {
        free -= 1;
        if (!free) void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      };
    }, []),
  );
  return (sideways: boolean) =>
    void ScreenOrientation.lockAsync(sideways ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP);
}
