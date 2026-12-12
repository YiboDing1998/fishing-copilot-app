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
