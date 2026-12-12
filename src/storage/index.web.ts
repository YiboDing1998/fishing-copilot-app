/** Web build: device preferences in localStorage (expo-sqlite's synchronous store is native only). */
export const prefs = {
  get(key: string): string | null {
    return globalThis.localStorage?.getItem(key) ?? null;
  },
  set(key: string, value: string): void {
    globalThis.localStorage?.setItem(key, value);
  },
  remove(key: string): void {
    globalThis.localStorage?.removeItem(key);
  },
};

/** Web build: the server data cache in localStorage (see index.ts). */
export const cacheStorage = {
  getItem: async (key: string) => globalThis.localStorage?.getItem(key) ?? null,
  setItem: async (key: string, value: string) => globalThis.localStorage?.setItem(key, value),
  removeItem: async (key: string) => globalThis.localStorage?.removeItem(key),
};
