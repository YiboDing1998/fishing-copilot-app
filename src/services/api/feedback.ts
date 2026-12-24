import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { request } from './client';

/** Where the feedback page was opened from (server docs/S4_INPUTS.md). */
export type FeedbackEntry = 'settings' | 'push' | 'popup';

export const FEEDBACK_MAX = 5000;

export const feedbackApi = {
  /** request_id: the same for a retry of the same words, so the server keeps them once. */
  send(text: string, via: 'text' | 'voice', entry: FeedbackEntry, request_id: string): Promise<{ ok: boolean }> {
    const app = `${Platform.OS} ${Constants.expoConfig?.version ?? ''}`.trim();
    return request('/api/feedback', { method: 'POST', body: { text, via, entry, request_id, app } });
  },
  /** Asked each time the app opens. The tutorial it also reports has no pages yet, so the app does not read it. */
  async popup(): Promise<'feedback' | ''> {
    return (await request<{ popup: 'feedback' | '' }>('/api/onboarding')).popup;
  },
  popupSeen(): Promise<unknown> {
    return request('/api/onboarding/seen', { method: 'POST', body: { popup: 'feedback' } });
  },
  /** The map was used (a search or a pin): the server does not remind this account to try the app. */
  mapUsed(): Promise<unknown> {
    return request('/api/usage', { method: 'POST', body: { kind: 'map' } });
  },
};
