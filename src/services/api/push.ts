import { request } from './client';

/** Notifications (server: copilot/push.py for browsers, copilot/push_expo.py for this app on a phone). */
export const pushApi = {
  /** The server's VAPID public key, for a browser subscription (web preview). */
  async webKey(): Promise<string> {
    return (await request<{ key: string }>('/api/push/key')).key;
  },
  webSubscribe(subscription: PushSubscriptionJSON) {
    return request('/api/push/subscribe', { method: 'POST', body: { subscription } });
  },
  webUnsubscribe(endpoint: string) {
    return request('/api/push/unsubscribe', { method: 'POST', body: { endpoint } });
  },
  /** This phone's Expo push token, for the account signed in now. */
  appSubscribe(token: string) {
    return request('/api/push/expo', { method: 'POST', body: { token } });
  },
  appUnsubscribe(token: string) {
    return request('/api/push/expo/remove', { method: 'POST', body: { token } });
  },
  /** A test notification to every device of this account (sent once when the switch is turned on, as on the web). */
  test(language: string) {
    return request('/api/push/test', { method: 'POST', body: { language } });
  },
};
