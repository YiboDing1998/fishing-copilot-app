import i18next from 'i18next';
import { create } from 'zustand';
import { currentLanguage, setLanguage } from '@/i18n';
import { ApiError } from '@/services/api/api-error';
import { authApi, type AuthState, type User } from '@/services/api/auth';
import { registerUnauthorizedHandler } from '@/services/api/client';
import { clearSessionCookie } from '@/services/api/session-cookie';
import { turnOff as leavePush } from '@/services/push';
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
    // The account's language wins over this phone's (a returning angler on a new phone); a new account takes the phone's.
    if (auth.signed_in && auth.language && auth.language !== currentLanguage()) setLanguage(auth.language);
    else if (auth.signed_in && !auth.language) authApi.setLanguage(currentLanguage()).catch(() => undefined);
    set({
      status: auth.signed_in && auth.user ? 'signedIn' : 'signedOut',
      user: auth.user,
      admin: auth.admin,
      signupCodeRequired: auth.signup_code_required,
    });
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
    // This device stops getting the account's notifications (offline: the next account to sign in takes it over).
    await leavePush().catch(() => undefined);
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

// A language switched on this phone becomes the account's, so notifications and the daily briefing come in it too.
i18next.on('languageChanged', (lang: string) => {
  if (useAuthStore.getState().status === 'signedIn') authApi.setLanguage(lang === 'zh' ? 'zh' : 'en').catch(() => undefined);
});

registerUnauthorizedHandler(() => useAuthStore.getState().clear());
