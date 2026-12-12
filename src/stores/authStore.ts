import { create } from 'zustand';
import { authApi, type User } from '@/services/api/auth';
import { registerUnauthorizedHandler } from '@/services/api/client';
import { clearServerCache } from '@/services/query';

type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthStore = {
  status: Status;
  user: User | null;
  admin: boolean;
  signupCodeRequired: boolean;
  /** Startup: ask the server whether the session cookie is still signed in. */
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
    const auth = await authApi.status();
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
    try {
      await authApi.signOut();
    } finally {
      // Signed out on this phone even if the server could not be reached; the session cookie expires on its own.
      get().clear();
    }
  },

  async deleteAccount(password) {
    await authApi.deleteAccount(password);
    get().clear();
  },

  clear() {
    // Everything that holds this account's data is emptied here, so the next account never sees it.
    void clearServerCache();
    set({ status: 'signedOut', user: null, admin: false });
  },
}));

registerUnauthorizedHandler(() => useAuthStore.getState().clear());
