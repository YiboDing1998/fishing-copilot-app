import { cachedPagesBytes, clearCachedPages, queryClient } from './query';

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
