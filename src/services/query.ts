import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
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
export const persistOptions = { persister, maxAge: 7 * DAY, buster: '3' };

/** Forgets everything the last account loaded, in memory and on the phone (sign-in, sign-out, account deletion). */
export async function clearServerCache() {
  queryClient.clear();
  await persister.removeClient();
}
