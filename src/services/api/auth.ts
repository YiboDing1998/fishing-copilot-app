import { request } from './client';

export type User = { email: string; name: string; memory_enabled: boolean };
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
  signUp(email: string, password: string, code: string): Promise<{ ok: boolean; user: User }> {
    return request('/api/signup', { method: 'POST', body: { email, password, code } });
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
