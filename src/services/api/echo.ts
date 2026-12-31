/** Echo, the app's agent and home (copilot/echo.py, echo_tools.py, reminders.py). */
import i18n from '@/i18n';
import type { SeasonPhase, TripLog } from './plan-types';
import { request } from './client';

export type Tracked = {
  id: string;
  water: string;
  species: string;
  conversation_id: string;
  kind: string;
  trip_date: string;
  phase: SeasonPhase;
};

/** An action Echo is waiting on the user to approve (their permissions say to ask first). */
export type PendingAction = { id: string; tool: string; label?: string; at?: number };
export type Permission = 'auto' | 'ask';
export type Permissions = { act: Permission; spend: Permission };

export type EchoState = {
  name: string;
  conversation_id: string;
  tracking: Tracked[];
  next_briefing: string;
  pending: PendingAction[];
  permissions: Permissions;
};

/** A reminder Echo shows in its thread: license dates, the night before a trip, after it. */
export type Reminder = {
  id: string;
  key?: string;
  url?: string;
  created: number;
  text: { en?: { title?: string; body?: string }; zh?: { title?: string; body?: string }; trip?: TripLog };
};

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** Reminder settings (copilot/reminder_prefs.py): whether the first-run guide was seen, and a rough location. */
export type ReminderPrefs = { onboarded: boolean; location: { at?: number; state?: string } | null };

// Never follow a link on a failed approval, including an interrupted response with HTTP 200.
async function action(path: string, body?: object) {
  const result = await request<{ ok: boolean; link?: string }>(path, { method: 'POST', body });
  if (result?.ok !== true) throw new Error(i18n.t('echo.actionUnconfirmed'));
  return result;
}

export const echoApi = {
  async state(): Promise<EchoState> {
    const raw = await request<Partial<EchoState>>('/api/echo');
    return {
      name: raw.name ?? 'Echo',
      conversation_id: raw.conversation_id ?? '',
      tracking: arr<Tracked>(raw.tracking),
      next_briefing: raw.next_briefing ?? '',
      pending: arr<PendingAction>(raw.pending),
      permissions: { act: raw.permissions?.act ?? 'ask', spend: raw.permissions?.spend ?? 'ask' },
    };
  },
  setPermission(key: keyof Permissions, value: Permission) {
    return request<{ permissions: Permissions }>('/api/echo/permissions', { method: 'POST', body: { [key]: value } });
  },
  approve(id: string, language: 'en' | 'zh') {
    return action(`/api/echo/actions/${encodeURIComponent(id)}/approve`, { language });
  },
  dismiss(id: string) {
    return action(`/api/echo/actions/${encodeURIComponent(id)}/dismiss`);
  },
  chooseTrip(answerId: string, reminderId: string | null, language: 'en' | 'zh') {
    return action('/api/echo/trip-response', { answer_id: answerId, reminder_id: reminderId, language });
  },
  async reminders(): Promise<Reminder[]> {
    return arr<Reminder>((await request<{ items?: Reminder[] }>('/api/reminders')).items);
  },
  async reminderPrefs(): Promise<ReminderPrefs> {
    const raw = await request<Partial<ReminderPrefs>>('/api/reminders/prefs');
    return { onboarded: !!raw.onboarded, location: raw.location ?? null };
  },
  /** The server keeps only the state and a point rounded to about 10 km (for license dates and seasons nearby). */
  setReminderPrefs(body: { onboarded?: true; location?: { latitude: number; longitude: number } }) {
    return request('/api/reminders/prefs', { method: 'POST', body });
  },
  dismissReminder(id: string) {
    return action(`/api/reminders/${encodeURIComponent(id)}/dismiss`);
  },
};

/** A tapped notification about one of Echo's cards ("/#/today/r<reminder id>", reminders.tap_url) → that reminder's id. */
export function reminderOf(link: string | undefined): string | null {
  return (link ?? '').match(/#\/today\/r([0-9a-f]+)$/)?.[1] ?? null;
}

/** A web link inside the app ("#/c/<id>", "/#/p/<id>") → the route it opens here, or null. */
export function appRoute(link: string | undefined): { pathname: string; id: string } | null {
  const m = (link ?? '').match(/#\/(c|p|u|post|today)\/([^/?#]+)/);
  if (!m || reminderOf(link)) return null;
  const path = { c: '/spot/[id]', p: '/post/[id]', u: '/user/[id]', post: '/spot/[id]', today: '/spot/[id]' }[m[1] as 'c'];
  return { pathname: path, id: decodeURIComponent(m[2]) };
}
