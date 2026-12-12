import Storage from 'expo-sqlite/kv-store';

/**
 * Device preferences (language, theme, temperature unit, research sources). Synchronous so the first
 * frame already renders with the saved choice. Not for secrets: the sign-in session is the server's
 * cookie, held by the platform's cookie store.
 */
export const prefs = {
  get(key: string): string | null {
    return Storage.getItemSync(key);
  },
  set(key: string, value: string): void {
    Storage.setItemSync(key, value);
  },
  remove(key: string): void {
    Storage.removeItemSync(key);
  },
};
