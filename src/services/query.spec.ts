import { Image } from 'expo-image';
import { cacheStorage } from '@/storage';
import { cachedPagesBytes, clearCachedPages, clearServerCache, queryClient } from './query';

jest.mock('@/storage', () => ({
  cacheStorage: { getItem: jest.fn(() => Promise.resolve(null)), setItem: jest.fn(() => Promise.resolve()), removeItem: jest.fn(() => Promise.resolve()) },
}));
jest.mock('expo-image', () => ({
  Image: { clearDiskCache: jest.fn(() => Promise.resolve(true)), clearMemoryCache: jest.fn(() => Promise.resolve(true)) },
}));

// A cached query holds a timer until it is dropped (gcTime); without this the test worker cannot exit.
afterAll(() => queryClient.clear());

describe('clearing the cache in Settings > Storage', () => {
  it('drops the cached pages but keeps who is signed in, so the app stays open and still opens offline', async () => {
    const account = { signed_in: true, user: { email: 'a@example.com' } };
    queryClient.setQueryData(['auth'], account);
    queryClient.setQueryData(['posts', 'mine'], [{ id: 'p1' }]);
    const before = cachedPagesBytes();

    await clearCachedPages();

    expect(queryClient.getQueryData(['auth'])).toEqual(account);
    expect(queryClient.getQueryData(['posts', 'mine'])).toBeUndefined();
    expect(cachedPagesBytes()).toBeLessThan(before);
  });
});

describe('signing out, signing in as someone else, deleting the account', () => {
  it('drops the pictures the last account loaded (private catch photos among them), not only its pages', async () => {
    queryClient.setQueryData(['posts', 'mine'], [{ id: 'p1' }]);

    await clearServerCache();

    expect(queryClient.getQueryData(['posts', 'mine'])).toBeUndefined();
    expect(cacheStorage.removeItem).toHaveBeenCalledWith('server-cache');
    expect(Image.clearDiskCache).toHaveBeenCalled();
    expect(Image.clearMemoryCache).toHaveBeenCalled();
  });
});
