import { QueryClient, dehydrate } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { Image } from 'expo-image';
import { cacheStorage } from '@/storage';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Server data through TanStack Query (Jimmy, 2026-12-12: pages must open from cache). A page shows what it loaded last
 * at once and refetches behind it when that is older than staleTime. The cache is written to the phone (expo-sqlite
 * kv-store; MMKV once the app ships as a development build, same API) and kept for a week.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 7 * DAY, // at least the persister's maxAge, or restored data would be dropped right away
      retry: 1,
    },
  },
});

const persister = createAsyncStoragePersister({ storage: cacheStorage, key: 'server-cache', throttleTime: 1000 });

/** Bump buster when a cached response shape changes, so old caches are thrown away instead of misread. */
export const persistOptions = { persister, maxAge: 7 * DAY, buster: '5' };

/**
 * Forgets everything the last account loaded, in memory and on the phone (sign-in, sign-out, account deletion): the
 * cached pages and the pictures they showed, private catch photos among them.
 */
export async function clearServerCache() {
  queryClient.clear();
  await Promise.all([persister.removeClient(), Image.clearDiskCache(), Image.clearMemoryCache()]);
}

/**
 * Settings > Storage: drops the pages kept on the phone but not who is signed in, so the app stays open (and still
 * opens offline). Pages on screen load again from the server; the rest load when they are next opened.
 */
export async function clearCachedPages() {
  const notAccount = (query: { queryKey: readonly unknown[] }) => query.queryKey[0] !== 'auth';
  queryClient.removeQueries({ predicate: notAccount, type: 'inactive' });
  await queryClient.invalidateQueries({ predicate: notAccount });
}

/** About how many bytes the cached pages take on the phone: the size of what the persister writes. */
export function cachedPagesBytes(): number {
  return new TextEncoder().encode(JSON.stringify(dehydrate(queryClient))).length;
}
