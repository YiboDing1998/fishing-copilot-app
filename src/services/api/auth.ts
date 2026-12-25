import type { AppLanguage } from '@/i18n';
import { request } from './client';

export type User = { email: string; name: string; memory_enabled: boolean };
/** `language` is what the server writes reminders in for this account (null until the app has told it). */
export type AuthState = { signed_in: boolean; user: User | null; signup_code_required: boolean; admin: boolean; language?: AppLanguage | null };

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
  deleteAccount(password: string): Promise<{ ok: boolean }> {
    return request('/api/account/delete', { method: 'POST', body: { password } });
  },
  /** A wrong current password answers 403, not 401: a 401 would sign the app out (see client.ts). */
  changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean }> {
    return request('/api/account/password', { method: 'POST', body: { current_password: currentPassword, new_password: newPassword } });
  },
  /** Signs every other phone and browser out of this account; this one stays signed in. */
  revokeOtherSessions(): Promise<{ ok: boolean }> {
    return request('/api/account/sessions/revoke', { method: 'POST' });
  },
  setLanguage(language: AppLanguage): Promise<{ ok: boolean }> {
    return request('/api/me/language', { method: 'POST', body: { language } });
  },
};
