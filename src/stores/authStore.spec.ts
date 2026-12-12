import { authApi } from '@/services/api/auth';
import { clearServerCache } from '@/services/query';
import { useAuthStore } from './authStore';

jest.mock('@/services/query', () => ({ clearServerCache: jest.fn(() => Promise.resolve()) }));
jest.mock('@/services/api/auth', () => ({
  authApi: {
    signIn: jest.fn(() => Promise.resolve()),
    signOut: jest.fn(() => Promise.resolve()),
    status: jest.fn(() => Promise.resolve({ signed_in: true, user: { email: 'b@example.com' }, admin: false, signup_code_required: false })),
  },
}));

describe('the phone never shows one account’s cached data to another', () => {
  beforeEach(() => jest.mocked(clearServerCache).mockClear());

  it('empties the cache on sign-out, even when the server cannot be reached', async () => {
    jest.mocked(authApi.signOut).mockRejectedValueOnce(new Error('offline'));
    await useAuthStore.getState().signOut().catch(() => undefined);
    expect(clearServerCache).toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('empties the cache before a new sign-in loads anything', async () => {
    await useAuthStore.getState().signIn('b@example.com', 'pw');
    expect(clearServerCache).toHaveBeenCalled();
    expect(jest.mocked(clearServerCache).mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(authApi.status).mock.invocationCallOrder[0]);
  });
});
