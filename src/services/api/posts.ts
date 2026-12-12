/** Community posts: feeds, a post, likes, comments, reports, my log (copilot/posts_routes.py, posts_social.py). */
import { request, serverUrl } from './client';

export type PostPhoto = { id: string; width: number; height: number; video?: boolean; duration?: number; ready?: boolean };

/** The numbers of the day a catch was made, as the server saved them with the post. */
export type PostConditions = {
  weather?: { high_f?: number; low_f?: number; max_wind_mph?: number };
  river?: { water_temp?: { now: number }; flow?: { now: number }; stage?: { now: number } };
};

export type Post = {
  id: string;
  fished_on: string;
  created: number;
  visibility: 'public' | 'private';
  water: string | null;
  county: string | null;
  state: string | null;
  species: string | null;
  count: number;
  size: string | null;
  method: string | null;
  rig: string | null;
  note: string | null;
  caught_at: string | null;
  length_in: number | null;
  weight_lb: number | null;
  mine: boolean;
  sample: boolean;
  lat: number | null;
  lon: number | null;
  approximate: boolean;
  conditions: PostConditions;
  photos: PostPhoto[];
  author: string;
  author_handle?: string;
  author_avatar?: string;
  author_followed?: boolean;
  likes: number;
  liked: boolean;
  comments: number;
  conversation_id?: string;
};

export type Comment = {
  id: string;
  body: string;
  created: number;
  author: string;
  author_handle: string;
  author_avatar: string;
  mine: boolean;
  by_owner: boolean;
  can_delete: boolean;
};

export type FeedScope = 'local' | 'national';
export const LOCAL_MILES = 50;

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
/** Entry check: lists the screens read without guarding are made arrays here once. */
const toPost = (raw: Partial<Post>): Post =>
  ({
    ...raw,
    photos: arr<PostPhoto>(raw.photos),
    conditions: raw.conditions ?? {},
    likes: raw.likes ?? 0,
    comments: raw.comments ?? 0,
    liked: !!raw.liked,
  }) as Post;
const posts = (v: unknown) => arr<Partial<Post>>(v).map(toPost);

export function photoUrl(photo: PostPhoto, thumb = false): string | undefined {
  return serverUrl(`/api/posts/photos/${photo.id}${thumb ? '?thumb=1' : ''}`);
}

export const postsApi = {
  async feed(scope: FeedScope, at?: { lat: number; lon: number } | null): Promise<Post[]> {
    const where = scope === 'local' && at ? `&lat=${at.lat}&lon=${at.lon}` : '';
    return posts((await request<{ items?: unknown }>(`/api/posts/feed?scope=${scope}${where}`)).items);
  },
  async mine(): Promise<Post[]> {
    return posts((await request<{ items?: unknown }>('/api/posts/mine')).items);
  },
  async get(id: string): Promise<Post> {
    return toPost((await request<{ item: Partial<Post> }>(`/api/posts/${encodeURIComponent(id)}`)).item);
  },
  like(id: string) {
    return request<{ likes: number; liked: boolean; comments: number }>(`/api/posts/${encodeURIComponent(id)}/like`, { method: 'POST', body: {} });
  },
  async comments(id: string): Promise<Comment[]> {
    return arr<Comment>((await request<{ items?: Comment[] }>(`/api/posts/${encodeURIComponent(id)}/comments`)).items);
  },
  async comment(id: string, body: string): Promise<Comment[]> {
    return arr<Comment>((await request<{ items?: Comment[] }>(`/api/posts/${encodeURIComponent(id)}/comments`, { method: 'POST', body: { body } })).items);
  },
  deleteComment(id: string) {
    return request(`/api/posts/comments/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  report(id: string) {
    return request(`/api/posts/${encodeURIComponent(id)}/report`, { method: 'POST', body: {} });
  },
  async setVisibility(id: string, visibility: Post['visibility']): Promise<Post> {
    return toPost((await request<{ item: Partial<Post> }>(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: { visibility } })).item);
  },
  async settings(): Promise<{ personalize: boolean }> {
    return { personalize: (await request<{ personalize?: boolean }>('/api/posts/settings')).personalize !== false };
  },
  async setPersonalize(personalize: boolean): Promise<{ personalize: boolean }> {
    return { personalize: (await request<{ personalize?: boolean }>('/api/posts/settings', { method: 'POST', body: { personalize } })).personalize !== false };
  },
  remove(id: string) {
    return request(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
