import { ApiError } from '@/services/api/api-error';
import { authApi } from '@/services/api/auth';
import { clearSessionCookie } from '@/services/api/session-cookie';
import { turnOff } from '@/services/push';
import { clearServerCache, queryClient } from '@/services/query';
import { currentLanguage, setLanguage } from '@/i18n';
import { useAuthStore } from './authStore';

jest.mock('@/services/query', () => ({
  clearServerCache: jest.fn(() => Promise.resolve()),
  queryClient: { getQueryData: jest.fn(), setQueryData: jest.fn() },
}));
jest.mock('@/services/push', () => ({ turnOff: jest.fn(() => Promise.resolve()) }));
jest.mock('@/services/api/session-cookie', () => ({ clearSessionCookie: jest.fn(() => Promise.resolve()) }));
jest.mock('@/services/api/auth', () => ({
  authApi: {
    signIn: jest.fn(() => Promise.resolve()),
    signOut: jest.fn(() => Promise.resolve()),
    setLanguage: jest.fn(() => Promise.resolve()),
    status: jest.fn(() => Promise.resolve({ signed_in: true, user: { email: 'b@example.com' }, admin: false, signup_code_required: false })),
  },
}));

const offline = new ApiError('Could not reach the server.', 0, 'network');
const lastAccount = { signed_in: true, user: { email: 'a@example.com', name: 'A', memory_enabled: true }, admin: false, signup_code_required: false };

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: 'loading', user: null });
});

describe('the phone never shows one account’s cached data to another', () => {
  it('empties the cache on sign-out, even when the server cannot be reached', async () => {
    jest.mocked(authApi.signOut).mockRejectedValueOnce(offline);
    await useAuthStore
      .getState()
      .signOut()
      .catch(() => undefined);
    expect(clearServerCache).toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('empties the cache before a new sign-in loads anything', async () => {
    await useAuthStore.getState().signIn('b@example.com', 'pw');
    expect(clearServerCache).toHaveBeenCalled();
    expect(jest.mocked(clearServerCache).mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(authApi.status).mock.invocationCallOrder[0]);
  });
});

describe('signing out offline does not sign back in on the next launch', () => {
  it('forgets the session cookie on the phone when the server cannot be reached', async () => {
    jest.mocked(authApi.signOut).mockRejectedValueOnce(offline);
    await useAuthStore
      .getState()
      .signOut()
      .catch(() => undefined);
    expect(clearSessionCookie).toHaveBeenCalled();
  });
});

describe('the next account on this phone does not get the last one’s notifications', () => {
  it('takes this device off the account before signing out, and still signs out offline', async () => {
    jest.mocked(turnOff).mockRejectedValueOnce(offline);
    await useAuthStore.getState().signOut();
    expect(turnOff).toHaveBeenCalled();
    expect(jest.mocked(turnOff).mock.invocationCallOrder[0]).toBeLessThan(jest.mocked(authApi.signOut).mock.invocationCallOrder[0]);
    expect(useAuthStore.getState().status).toBe('signedOut');
  });
});

describe('notifications and the daily briefing come in the angler’s language', () => {
  it('opens a new phone in the account’s language, and gives a new account the phone’s', async () => {
    setLanguage('en');
    jest.mocked(authApi.status).mockResolvedValueOnce({ ...lastAccount, language: 'zh' });
    await useAuthStore.getState().bootstrap();
    expect(currentLanguage()).toBe('zh');
    jest.mocked(authApi.status).mockResolvedValueOnce({ ...lastAccount, language: null });
    await useAuthStore.getState().bootstrap();
    expect(authApi.setLanguage).toHaveBeenLastCalledWith('zh');
  });

  it('keeps the account’s language when it is switched on the phone', () => {
    useAuthStore.setState({ status: 'signedIn' });
    setLanguage('en');
    expect(authApi.setLanguage).toHaveBeenLastCalledWith('en');
  });
});

describe('launching without a network', () => {
  it('opens as the last signed-in account from the phone’s cache', async () => {
    jest.mocked(authApi.status).mockRejectedValueOnce(offline);
    jest.mocked(queryClient.getQueryData).mockReturnValueOnce(lastAccount);
    await useAuthStore.getState().bootstrap();
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', user: lastAccount.user });
  });

  it('still shows the retry when nothing is cached (signed out last, or first launch)', async () => {
    jest.mocked(authApi.status).mockRejectedValueOnce(offline);
    await expect(useAuthStore.getState().bootstrap()).rejects.toBe(offline);
    expect(useAuthStore.getState().status).toBe('loading');
  });

  it('does not treat a server error as offline', async () => {
    const down = new ApiError('Request failed (500)', 500);
    jest.mocked(authApi.status).mockRejectedValueOnce(down);
    jest.mocked(queryClient.getQueryData).mockReturnValueOnce(lastAccount);
    await expect(useAuthStore.getState().bootstrap()).rejects.toBe(down);
  });
});
