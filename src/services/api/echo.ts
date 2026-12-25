/** Echo, the app's agent and home (copilot/echo.py, echo_tools.py, reminders.py). */
import type { SeasonPhase } from './plan-types';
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
  text: { en?: { title?: string; body?: string }; zh?: { title?: string; body?: string } };
};

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** The four kinds of reminders Echo sends (copilot/reminder_prefs.py KINDS). */
export const REMINDER_KINDS = ['spots', 'licenses', 'seasons', 'trip'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];
/** Reminder settings: which kinds are on, whether the first-run guide was seen, and a rough location. */
export type ReminderPrefs = { prefs: Record<ReminderKind, boolean>; onboarded: boolean; location: { at?: number; state?: string } | null };
type ReminderPrefsBody = {
  prefs?: Partial<Record<ReminderKind, boolean>>;
  onboarded?: true;
  location?: { latitude: number; longitude: number };
  forget_location?: true;
};

// A kind the server did not mention is on, which is the server's own default.
const toReminderPrefs = (raw: Partial<ReminderPrefs>): ReminderPrefs => ({
  prefs: Object.fromEntries(REMINDER_KINDS.map((k) => [k, raw.prefs?.[k] !== false])) as Record<ReminderKind, boolean>,
  onboarded: !!raw.onboarded,
  location: raw.location ?? null,
});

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
    return request<{ ok: boolean; link?: string }>(`/api/echo/actions/${encodeURIComponent(id)}/approve`, { method: 'POST', body: { language } });
  },
  dismiss(id: string) {
    return request(`/api/echo/actions/${encodeURIComponent(id)}/dismiss`, { method: 'POST' });
  },
  async reminders(): Promise<Reminder[]> {
    return arr<Reminder>((await request<{ items?: Reminder[] }>('/api/reminders')).items);
  },
  async reminderPrefs(): Promise<ReminderPrefs> {
    return toReminderPrefs(await request('/api/reminders/prefs'));
  },
  /** The server keeps only the state and a point rounded to about 10 km (for license dates and seasons nearby). */
  async setReminderPrefs(body: ReminderPrefsBody): Promise<ReminderPrefs> {
    return toReminderPrefs(await request('/api/reminders/prefs', { method: 'POST', body }));
  },
  dismissReminder(id: string) {
    return request(`/api/reminders/${encodeURIComponent(id)}/dismiss`, { method: 'POST' });
  },
};

/** A web link inside the app ("#/c/<id>", "/#/p/<id>") → the route it opens here, or null. */
export function appRoute(link: string | undefined): { pathname: string; id: string } | null {
  const m = (link ?? '').match(/#\/(c|p|u|post|today)\/([^/?#]+)/);
  if (!m) return null;
  const path = { c: '/spot/[id]', p: '/post/[id]', u: '/user/[id]', post: '/spot/[id]', today: '/spot/[id]' }[m[1] as 'c'];
  return { pathname: path, id: decodeURIComponent(m[2]) };
}
