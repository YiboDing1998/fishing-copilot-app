import { create } from 'zustand';
import i18next, { currentLanguage } from '@/i18n';
import { ApiError } from '@/services/api/api-error';
import { authApi, type AuthState, type User } from '@/services/api/auth';
import { registerUnauthorizedHandler } from '@/services/api/client';
import { clearSessionCookie } from '@/services/api/session-cookie';
import { clearServerCache, queryClient } from '@/services/query';

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthStore = {
  status: Status;
  user: User | null;
  admin: boolean;
  signupCodeRequired: boolean;
  /** Startup: ask the server whether the session cookie is still signed in; offline, open from the phone's cache. */
  bootstrap: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  /** Local sign-out without a server call (the server already ended the session). */
  clear: () => void;
};

export const useAuthStore = create<AuthStore>((set, get) => ({
  status: 'loading',
  user: null,
  admin: false,
  signupCodeRequired: false,

  async bootstrap() {
    let auth: AuthState;
    try {
      auth = await authApi.status();
      queryClient.setQueryData(['auth'], auth);
    } catch (err) {
      // No network at launch: open as the account this phone was last signed in to, kept in the query cache (which is
      // emptied on every sign-in, sign-out and account deletion). Pages show their cached data; the first server answer
      // settles the session (a 401 signs out). Without a cached account the error goes to the retry screen.
      const cached = queryClient.getQueryData<AuthState>(['auth']);
      if (!(err instanceof ApiError && err.code === 'network') || !cached) throw err;
      auth = cached;
    }
    set({
      status: auth.signed_in && auth.user ? 'signedIn' : 'signedOut',
      user: auth.user,
      admin: auth.admin,
      signupCodeRequired: auth.signup_code_required,
    });
    // The server writes this account's reminders in its language: keep that the language this phone shows.
    if (auth.signed_in && auth.language !== currentLanguage()) authApi.setLanguage(currentLanguage()).catch(() => undefined);
  },

  async signIn(email, password) {
    await authApi.signIn(email.trim(), password);
    await clearServerCache(); // another account may have used this phone: never show its cached data
    await get().bootstrap();
  },

  async signUp(email, password, code) {
    await authApi.signUp(email.trim(), password, code.trim());
    await clearServerCache();
    await get().bootstrap();
  },

  async signOut() {
    try {
      await authApi.signOut();
    } finally {
      // Signed out on this phone even if the server could not be reached: clear() also forgets the session cookie.
      get().clear();
    }
  },

  async deleteAccount(password) {
    await authApi.deleteAccount(password);
    get().clear();
  },

  clear() {
    // Everything that holds this account's data is emptied here, so the next account never sees it. The cookie goes
    // too, or the next launch would sign the same account back in (it lasts 90 days on the server).
    void clearServerCache();
    void clearSessionCookie();
    set({ status: 'signedOut', user: null, admin: false });
  },
}));

registerUnauthorizedHandler(() => useAuthStore.getState().clear());
// Chosen in Settings (or on the sign-in page, where nobody is signed in yet): the account follows.
i18next.on('languageChanged', () => {
  if (useAuthStore.getState().status === 'signedIn') authApi.setLanguage(currentLanguage()).catch(() => undefined);
});
