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

/**
 * The server data cache (services/query.ts): the account's last loaded lists, so pages open at once and refresh behind.
 * Asynchronous, in its own key. Emptied on sign-in, sign-out and account deletion (authStore).
 */
export const cacheStorage = {
  getItem: (key: string) => Storage.getItem(key),
  setItem: (key: string, value: string) => Storage.setItem(key, value),
  removeItem: (key: string) => Storage.removeItem(key),
};
