import i18next from 'i18next';
import { create } from 'zustand';
import { currentLanguage, setLanguage } from '@/i18n';
import { ApiError } from '@/services/api/api-error';
import { authApi, type AuthState, type User } from '@/services/api/auth';
import { registerUnauthorizedHandler } from '@/services/api/client';
import { clearSessionCookie } from '@/services/api/session-cookie';
import { turnOff as leavePush } from '@/services/push';
import { deviceId } from '@/services/device-id';
import { clearServerCache, queryClient } from '@/services/query';
import { prefs } from '@/storage';

/** How this phone was used last: 'guest', 'account', or 'out' after signing out. Never used, or a guest: it opens as a guest. */
const LAST = 'auth.last';

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthStore = {
  status: Status;
  user: User | null;
  admin: boolean;
  signupCodeRequired: boolean;
  /** false once the server said guest mode is closed (its GUEST_MODE switch). */
  guestOpen: boolean;
  /** This phone signed up before but opened as a guest: the app offers signing in, once. */
  offerSignIn: boolean;
  /** Startup: ask the server whether the session cookie is still signed in; offline, open from the phone's cache. */
  bootstrap: () => Promise<void>;
  openAsGuest: () => Promise<void>;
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
  guestOpen: true,
  offerSignIn: false,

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
    if (!auth.signed_in && prefs.get(LAST) !== 'account' && prefs.get(LAST) !== 'out') {
      // Guest mode closed, or too many guests from this network: the sign-in page.
      const entered = await enterAsGuest().catch(() => false);
      if (entered) auth = await authApi.status();
    }
    if (auth.signed_in) prefs.set(LAST, auth.user?.guest ? 'guest' : 'account');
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

  async openAsGuest() {
    await enterAsGuest();
    await get().bootstrap();
  },

  async signIn(email, password) {
    const { user } = await authApi.signIn(email.trim(), password);
    await reopen(user);
  },

  async signUp(email, password, code) {
    const { user } = await authApi.signUp(email.trim(), password, code.trim(), await deviceId());
    if (!get().user?.guest) return reopen(user);
    // A guest keeps the account, and the page that asked for signing up keeps what was typed on it.
    prefs.set(LAST, 'account');
    queryClient.setQueryData<AuthState>(['auth'], (auth) => auth && { ...auth, user });
    set({ user });
    void queryClient.invalidateQueries({ queryKey: ['quota'] });
  },

  async signOut() {
    // This device stops getting the account's notifications (offline: the next account to sign in takes it over).
    await leavePush().catch(() => undefined);
    try {
      await authApi.signOut();
    } finally {
      prefs.set(LAST, 'out');
      // Signed out on this phone even if the server could not be reached: clear() also forgets the session cookie.
      get().clear();
    }
  },

  async deleteAccount(password) {
    await authApi.deleteAccount(password);
    prefs.set(LAST, 'out');
    get().clear();
  },

  clear() {
    // Everything that holds this account's data is emptied here, so the next account never sees it. The cookie goes
    // too, or the next launch would sign the same account back in (it lasts 90 days on the server).
    void clearServerCache();
    void clearSessionCookie();
    set({ status: 'signedOut', user: null, admin: false, offerSignIn: false });
  },
}));

async function enterAsGuest(): Promise<boolean> {
  try {
    const { has_account } = await authApi.guest(await deviceId());
    await clearServerCache(); // an account may have used this phone before
    useAuthStore.setState({ guestOpen: true, offerSignIn: has_account });
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) useAuthStore.setState({ guestOpen: false });
    throw err;
  }
}

/**
 * After signing in or up, from the sign-in page or as a guest: another account may have used this phone, so its cached
 * data goes, and 'loading' closes every page that still holds some of it.
 */
async function reopen(user: User) {
  await clearServerCache();
  useAuthStore.setState({ status: 'loading', offerSignIn: false });
  await useAuthStore
    .getState()
    .bootstrap()
    .catch(() => useAuthStore.setState({ status: 'signedIn', user }));
}

// A language switched on this phone becomes the account's, so notifications and the daily briefing come in it too.
i18next.on('languageChanged', (lang: string) => {
  if (useAuthStore.getState().status === 'signedIn') authApi.setLanguage(lang === 'zh' ? 'zh' : 'en').catch(() => undefined);
});

registerUnauthorizedHandler(() => useAuthStore.getState().clear());
