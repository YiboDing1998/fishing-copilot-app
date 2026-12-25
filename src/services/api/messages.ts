/** Private messages and the activity lists: likes, new followers, comments on my posts and my comments (copilot/dm.py). */
import type { PersonCard } from './people';
import { request } from './client';

export type Thread = { with: PersonCard; last: string; last_mine: boolean; updated: number; unread: number };
export type DirectMessage = { id: string; body: string; created: number; mine: boolean };
export type ActivityKind = 'likes' | 'followers' | 'comments';
export const ACTIVITY_KINDS: ActivityKind[] = ['likes', 'followers', 'comments'];
export type Activity = {
  who: PersonCard;
  at: number;
  new: boolean;
  post: string;
  cover: string;
  words: string;
  species: string;
  /** What was liked or answered: my post, or a comment of mine. */
  on: 'post' | 'comment';
};

/** Who may start a conversation with me. Someone I wrote to first can always answer. */
export const DM_FROM = ['everyone', 'following', 'nobody'] as const;
export type DmFrom = (typeof DM_FROM)[number];

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const toDmFrom = (raw: { from?: unknown }): DmFrom => (DM_FROM.includes(raw.from as DmFrom) ? (raw.from as DmFrom) : 'everyone');

export const messagesApi = {
  async threads(): Promise<Thread[]> {
    return arr<Thread>((await request<{ items?: Thread[] }>('/api/messages')).items);
  },
  async unread(): Promise<number> {
    return (await request<{ unread?: number }>('/api/messages/unread')).unread ?? 0;
  },
  async thread(handle: string): Promise<{ who: PersonCard; items: DirectMessage[] }> {
    const raw = await request<{ who: PersonCard; items?: DirectMessage[] }>(`/api/messages/with/${encodeURIComponent(handle)}`);
    return { who: raw.who, items: arr<DirectMessage>(raw.items) };
  },
  /** Sends and answers with the whole conversation, as the server returns it. */
  async send(handle: string, body: string): Promise<DirectMessage[]> {
    return arr<DirectMessage>(
      (await request<{ items?: DirectMessage[] }>(`/api/messages/with/${encodeURIComponent(handle)}`, { method: 'POST', body: { body } })).items,
    );
  },
  async news(): Promise<Record<ActivityKind, number>> {
    const raw = await request<Partial<Record<ActivityKind, number>>>('/api/messages/activity');
    return { likes: raw.likes ?? 0, followers: raw.followers ?? 0, comments: raw.comments ?? 0 };
  },
  async from(): Promise<DmFrom> {
    return toDmFrom(await request('/api/messages/settings'));
  },
  async setFrom(from: DmFrom): Promise<DmFrom> {
    return toDmFrom(await request('/api/messages/settings', { method: 'POST', body: { from } }));
  },
  async activity(kind: ActivityKind): Promise<Activity[]> {
    const items = arr<Partial<Activity>>((await request<{ items?: unknown }>(`/api/messages/activity/${kind}`)).items);
    // A server before fishing-copilot-v2 PR 169 has no `on`: everything there is about a post.
    return items.map((it) => ({ ...it, on: it.on === 'comment' ? 'comment' : 'post' }) as Activity);
  },
};
