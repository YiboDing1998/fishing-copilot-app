/** Anglers: profiles, follows, follower lists, editing my profile (copilot/people.py). */
import type { Post } from './posts';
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
  async photo(kind: 'avatar' | 'cover', file: { uri: string; name: string; type: string }): Promise<Profile> {
    const form = new FormData();
    form.append('photo', file as unknown as Blob);
    return toProfile(await request(`/api/people/me/photo?kind=${kind}`, { method: 'POST', form }));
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
};
