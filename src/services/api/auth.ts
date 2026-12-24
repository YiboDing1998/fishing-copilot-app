import { request } from './client';

/** guest: opened without signing up (server copilot/guests.py); its email is empty. */
export type User = { email: string; name: string; memory_enabled: boolean; guest?: boolean };
export type AuthState = { signed_in: boolean; user: User | null; signup_code_required: boolean; admin: boolean;
  /** The account's language, kept on the server so every device and every notification uses it (null until set). */
  language?: 'en' | 'zh' | null;
};

export const authApi = {
  status(): Promise<AuthState> {
    return request('/api/auth');
  },
  signIn(email: string, password: string): Promise<{ ok: boolean; user: User }> {
    return request('/api/login', { method: 'POST', body: { email, password } });
  },
  /** Opens as this phone's guest. has_account: the phone signed up before, so signing in should be offered. */
  guest(device_id: string): Promise<{ ok: boolean; user: User; has_account: boolean }> {
    return request('/api/guest', { method: 'POST', body: { device_id } });
  },
  /** A signed-in guest keeps the same account, with everything in it. */
  signUp(email: string, password: string, code: string, device_id: string): Promise<{ ok: boolean; user: User }> {
    return request('/api/signup', { method: 'POST', body: { email, password, code, device_id } });
  },
  signOut(): Promise<{ ok: boolean }> {
    return request('/api/logout', { method: 'POST' });
  },
  setLanguage(language: 'en' | 'zh') {
    return request('/api/me/language', { method: 'POST', body: { language } });
  },
  deleteAccount(password: string): Promise<{ ok: boolean }> {
    return request('/api/account/delete', { method: 'POST', body: { password } });
  },
};
