import { TurboModuleRegistry, type TurboModule } from 'react-native';

interface NetworkingSpec extends TurboModule {
  clearCookies(callback: (cleared: boolean) => void): void;
}

/**
 * Forgets the session cookie on this phone without asking the server, so signing out works offline too (the server
 * session itself ends when it expires or on the next sign-out that reaches it). React Native's own networking module
 * can only clear the app's whole cookie store; the server's session cookie is the only cookie the app has.
 */
export function clearSessionCookie(): Promise<void> {
  const networking = TurboModuleRegistry.get<NetworkingSpec>('Networking');
  return new Promise((resolve) => {
    if (networking) networking.clearCookies(() => resolve());
    else resolve();
  });
}
