/** Anglers: profiles, follows, follower lists, search, blocks, reports, editing my profile (copilot/people.py). */
import type { PickedFile, Post, ReportReason } from './posts';
import { request } from './client';

/** How a person shows in lists, posts and messages: never an email or account id. */
export type PersonCard = {
  handle: string;
  name: string;
  avatar: string;
  bio: string;
  me: boolean;
  official: boolean;
  followed?: boolean;
};

export type Profile = PersonCard & {
  cover: string;
  following: number;
  followers: number;
  likes: number;
  follows_me: boolean;
  /** I blocked this angler: their page shows no posts until I take the block back. */
  blocked: boolean;
  posts: Post[];
};

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const toProfile = (raw: Partial<Profile>): Profile => ({
  handle: raw.handle ?? '',
  name: raw.name ?? '',
  avatar: raw.avatar ?? '',
  bio: raw.bio ?? '',
  me: !!raw.me,
  official: !!raw.official,
  followed: raw.followed,
  cover: raw.cover ?? '',
  following: raw.following ?? 0,
  followers: raw.followers ?? 0,
  likes: raw.likes ?? 0,
  follows_me: !!raw.follows_me,
  blocked: !!raw.blocked, // not sent by a server before fishing-copilot-v2 PR 169, which has no blocks
  posts: arr<Post>(raw.posts),
});

export const peopleApi = {
  async me(): Promise<Profile> {
    return toProfile(await request('/api/people/me'));
  },
  async get(handle: string): Promise<Profile> {
    return toProfile(await request(`/api/people/${encodeURIComponent(handle)}`));
  },
  async edit(body: { name?: string; bio?: string }): Promise<Profile> {
    return toProfile(await request('/api/people/me', { method: 'PATCH', body }));
  },
  /** My avatar or my cover. The limit is the one of a post's photo: a full photo on a phone network takes a while. */
  async photo(kind: 'avatar' | 'cover', file: PickedFile): Promise<Profile> {
    const form = new FormData();
    form.append('photo', file as unknown as Blob);
    return toProfile(await request(`/api/people/me/photo?kind=${kind}`, { method: 'POST', form, timeoutMs: 120_000 }));
  },
  follow(handle: string) {
    return request<{ following: boolean; followers: number }>(`/api/people/${encodeURIComponent(handle)}/follow`, { method: 'POST', body: {} });
  },
  /** People I blocked (Settings > Privacy). Blocking itself is on posts, comments and profiles. */
  async blocked(): Promise<PersonCard[]> {
    return arr<PersonCard>((await request<{ items?: PersonCard[] }>('/api/people/blocked')).items);
  },
  unblock(handle: string) {
    return request<{ blocked: boolean }>(`/api/people/${encodeURIComponent(handle)}/block`, { method: 'DELETE' });
  },
  async list(handle: string, side: 'followers' | 'following'): Promise<PersonCard[]> {
    return arr<PersonCard>((await request<{ items?: PersonCard[] }>(`/api/people/${encodeURIComponent(handle)}/${side}`)).items);
  },
  /**
   * Blocks an angler. It works both ways: neither sees the other's posts, comments or page, the follows between
   * the two end, and neither can message the other. They are not told.
   */
  block(handle: string) {
    return request<{ blocked: boolean }>(`/api/people/${encodeURIComponent(handle)}/block`, { method: 'POST', body: {} });
  },
  /** Anglers whose public name holds every word, at most 30. */
  async search(q: string): Promise<PersonCard[]> {
    return arr<PersonCard>((await request<{ items?: PersonCard[] }>(`/api/people/search?q=${encodeURIComponent(q)}`)).items);
  },
  report(handle: string, reason: ReportReason, note: string) {
    return request(`/api/people/${encodeURIComponent(handle)}/report`, { method: 'POST', body: { reason, note } });
  },
};
