import { QueryClient, dehydrate } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { postsApi } from './api/posts';
import { feedOptions } from './queries';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('expo-location', () => ({
  Accuracy: { Low: 2 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getCurrentPositionAsync: jest.fn(() => Promise.resolve({ coords: { latitude: 47.6101, longitude: -122.2015 } })),
}));
jest.mock('./api/posts', () => ({ postsApi: { feed: jest.fn() } }));
jest.mock('./query', () => ({ queryClient: {} }));

describe('the Nearby feed', () => {
  it('is asked around where the phone is, and that point is not written to the phone with the cached pages', async () => {
    jest.mocked(postsApi.feed).mockResolvedValueOnce({ posts: [], next: 40 }).mockResolvedValueOnce({ posts: [], next: null });
    const client = new QueryClient();

    await client.fetchInfiniteQuery({ ...feedOptions('local'), pages: 2 });

    const here = { lat: 47.6101, lon: -122.2015 };
    expect(postsApi.feed).toHaveBeenNthCalledWith(1, 'local', here, null);
    // Page two stays around the same point: the phone is located once.
    expect(postsApi.feed).toHaveBeenNthCalledWith(2, 'local', here, 40);
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    const written = JSON.stringify(dehydrate(client));
    expect(written).not.toContain('47.61');
    expect(written).not.toContain('122.2');
    client.clear();
  });
});
