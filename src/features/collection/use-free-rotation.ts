import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';

/**
 * While the page that calls this is open it turns with the phone; leaving it puts the app upright again.
 * Returns `turn`, for the page's own button: it holds the screen sideways or upright however the phone is held
 * (a phone with its rotation lock on never turns by itself).
 */
export function useFreeRotation() {
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      void ScreenOrientation.unlockAsync();
      return () => void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    }, []),
  );
  return (sideways: boolean) =>
    void ScreenOrientation.lockAsync(sideways ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP);
}
