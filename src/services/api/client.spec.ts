import { ApiError, registerUnauthorizedHandler, request } from './client';

const reply = (status: number, body: unknown) => jest.fn().mockResolvedValue({ status, ok: status >= 200 && status < 300, json: () => Promise.resolve(body) });

describe('request', () => {
  const signOut = jest.fn();
  beforeEach(() => {
    signOut.mockReset();
    registerUnauthorizedHandler(signOut);
  });

  it('signs the app out when the session has ended', async () => {
    globalThis.fetch = reply(401, { error: 'Sign in first.' }) as unknown as typeof fetch;
    await expect(request('/api/today')).rejects.toMatchObject({ status: 401, message: 'Sign in first.' });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('keeps the user on the sign-in page when the password is wrong', async () => {
    globalThis.fetch = reply(401, { error: 'Wrong email or password.' }) as unknown as typeof fetch;
    await expect(request('/api/login', { method: 'POST', body: {} })).rejects.toThrow('Wrong email or password.');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('says why a plan was refused, so a guest is sent to sign up', async () => {
    globalThis.fetch = reply(402, { error: 'Sign up for more.', quota: { status: 'signup_required' } }) as unknown as typeof fetch;
    await expect(request('/api/research', { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'signup_required' });
    globalThis.fetch = reply(402, { error: 'Sign up for more.', quota: 'signup_required' }) as unknown as typeof fetch; // identifying a fish
    await expect(request('/api/fish/identify', { method: 'POST' })).rejects.toMatchObject({ code: 'signup_required' });
  });

  it('says the server could not be reached when the network is down', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed')) as unknown as typeof fetch;
    const err = await request('/api/today').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('network');
  });
});
