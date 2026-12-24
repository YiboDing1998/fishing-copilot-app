import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const KEY = 'guest-device-id';

/**
 * This phone's random number for guest mode (server copilot/guests.py), made once. It opens the phone's guest account,
 * so it is kept in the system's secure storage (iOS Keychain, Android Keystore) and only sent to our server.
 */
export async function deviceId(): Promise<string> {
  const known = await SecureStore.getItemAsync(KEY);
  if (known) return known;
  const made = Array.from(Crypto.getRandomBytes(24), (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY, made);
  return made;
}
