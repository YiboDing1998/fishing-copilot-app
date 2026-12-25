/**
 * Community posts: feeds, search, a post, likes, saves, comments and their replies, reports, my log
 * (copilot/posts_routes.py, posts_social.py, posts_saved.py, report_abuse.py).
 */
import { request, serverUrl } from './client';

export type PostPhoto = { id: string; width: number; height: number; video?: boolean; duration?: number; ready?: boolean };

/** The numbers of the day a catch was made, as the server saved them with the post. */
export type PostConditions = {
  weather?: { high_f?: number; low_f?: number; max_wind_mph?: number };
  river?: { water_temp?: { now: number }; flow?: { now: number }; stage?: { now: number } };
  /** Filled in after saving when the catch has a time and a spot: the numbers of that hour. */
  at_catch?: Moment;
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
  /** How many anglers saved it, and whether I did. Who saved a post is never shown. */
  saves: number;
  saved: boolean;
  conversation_id?: string;
  exact?: boolean;
  species_ai?: FishGuess;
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
  /** '' for a first-level comment, else the id of the first-level comment this reply hangs under. */
  parent: string;
  /** Whom a reply to another reply answers; null for a first-level comment or a reply to it. */
  reply_to: { name: string; handle: string } | null;
  likes: number;
  liked: boolean;
};

/** One page of a feed or a search. `next` goes back as the cursor of the following page; null at the end. */
export type PostPage = { posts: Post[]; next: number | null };

/** Why something is reported (copilot/report_abuse.py REASONS); the server refuses any other word. */
export const REPORT_REASONS = ['spam', 'harassment', 'inappropriate', 'illegal', 'false', 'privacy', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_NOTE_MAX = 150;
export const COMMENT_MAX = 500;

/** What the model saw on an uploaded photo (posts_media.identify); only offered, the angler confirms. */
export type FishGuess = { fish_visible?: boolean; species?: string; confidence?: number; alternatives?: string[] };
export type Upload = {
  id: string;
  width: number;
  height: number;
  guess: FishGuess;
  video?: boolean;
  duration?: number;
  meta?: { time?: string; lat?: number; lon?: number };
};
/** A file picked on the phone, as React Native's FormData takes it. */
export type PickedFile = { uri: string; name: string; type: string };

/** The fields of a new or edited post (copilot/posts_routes.py post_create / post_edit). */
export type PostDraft = {
  conversation_id?: string;
  skunk: boolean;
  photo_ids: string[];
  species: string;
  species_ai?: FishGuess;
  rig: string;
  method: string;
  lat: number | null;
  lon: number | null;
  water: string;
  county: string;
  state: string;
  visibility: Post['visibility'];
  exact: boolean;
  note: string;
  fished_on: string;
  caught_at: string;
  length_in: string;
  weight_lb: string;
  meta?: Record<string, string>;
};

/** The weather, water, tide and moon at the hour and spot of a catch (copilot/catch_conditions.py). */
export type Moment = {
  weather?: { air_f?: number; sky?: string; wind_mph?: number; wind_from?: string; pressure_hpa?: number; pressure_trend?: string };
  water?: { water_temp_f?: number; flow_cfs?: number; level_ft?: number };
  tide?: { stage?: 'rising' | 'falling' };
  moon?: { phase: string; illumination: number };
};

export type FeedScope = 'following' | 'local' | 'national';

const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
/**
 * Entry check: lists the screens read without guarding are made arrays here once. A server older than
 * fishing-copilot-v2 PR 169 sends no saves, no reply fields and no `next`: they read as "none" here. Drop those
 * defaults once every server the app talks to has that change.
 */
const toPost = (raw: Partial<Post>): Post =>
  ({
    ...raw,
    photos: arr<PostPhoto>(raw.photos),
    conditions: raw.conditions ?? {},
    likes: raw.likes ?? 0,
    comments: raw.comments ?? 0,
    liked: !!raw.liked,
    saves: raw.saves ?? 0,
    saved: !!raw.saved,
  }) as Post;
const posts = (v: unknown) => arr<Partial<Post>>(v).map(toPost);
const toPage = (raw: { items?: unknown; next?: number | null }): PostPage => ({ posts: posts(raw.items), next: raw.next ?? null });
const toComments = (v: unknown): Comment[] =>
  arr<Partial<Comment>>(v).map((c) => ({ ...c, parent: c.parent ?? '', reply_to: c.reply_to ?? null, likes: c.likes ?? 0, liked: !!c.liked }) as Comment);
const one = (id: string) => encodeURIComponent(id);

export function photoUrl(photo: PostPhoto, thumb = false): string | undefined {
  return serverUrl(`/api/posts/photos/${photo.id}${thumb ? '?thumb=1' : ''}`);
}

/** The MP4 of a video (its poster frame is photoUrl of the same item). */
export function videoUrl(photo: PostPhoto): string | undefined {
  return serverUrl(`/api/posts/videos/${photo.id}`);
}

export const postsApi = {
  /** A page of Following, Nearby (around `at`) or Everyone; `before` is the last page's `next`. */
  async feed(scope: FeedScope, at: { lat: number; lon: number } | null, before: number | null): Promise<PostPage> {
    if (scope === 'following') return toPage(await request(`/api/posts/following${before ? `?before=${before}` : ''}`));
    const where = scope === 'local' && at ? `&lat=${at.lat}&lon=${at.lon}` : '';
    return toPage(await request(`/api/posts/feed?scope=${scope}${where}${before ? `&before=${before}` : ''}`));
  },
  /** Public posts where every word is in the water, place, fish, method, rig, note or the angler's name. */
  async search(q: string, before: number | null): Promise<PostPage> {
    return toPage(await request(`/api/posts/search?q=${encodeURIComponent(q)}${before ? `&before=${before}` : ''}`));
  },
  async saved(): Promise<Post[]> {
    return posts((await request<{ items?: unknown }>('/api/posts/saved')).items);
  },
  async liked(): Promise<Post[]> {
    return posts((await request<{ items?: unknown }>('/api/posts/liked')).items);
  },
  save(id: string, on: boolean) {
    return request<{ saved: boolean; saves: number }>(`/api/posts/${one(id)}/save`, on ? { method: 'POST', body: {} } : { method: 'DELETE' });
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
  /** First-level comments, most liked first, each followed by its replies. */
  async comments(id: string): Promise<Comment[]> {
    return toComments((await request<{ items?: unknown }>(`/api/posts/${one(id)}/comments`)).items);
  },
  /** Writes a comment, or a reply when `replyTo` is the id of the comment answered; answers with all the comments. */
  async comment(id: string, body: string, replyTo?: string): Promise<Comment[]> {
    return toComments((await request<{ items?: unknown }>(`/api/posts/${one(id)}/comments`, { method: 'POST', body: { body, reply_to: replyTo } })).items);
  },
  deleteComment(id: string) {
    return request(`/api/posts/comments/${one(id)}`, { method: 'DELETE' });
  },
  likeComment(id: string, on: boolean) {
    return request<{ liked: boolean; likes: number }>(`/api/posts/comments/${one(id)}/like`, on ? { method: 'POST', body: {} } : { method: 'DELETE' });
  },
  report(id: string, reason: ReportReason, note: string) {
    return request(`/api/posts/${one(id)}/report`, { method: 'POST', body: { reason, note } });
  },
  reportComment(id: string, reason: ReportReason, note: string) {
    return request(`/api/posts/comments/${one(id)}/report`, { method: 'POST', body: { reason, note } });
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
  /** Uploads one photo; the server keeps it unattached until a post takes it, and says what fish it sees. */
  uploadPhoto(file: PickedFile, hint: string): Promise<Upload> {
    const form = new FormData();
    form.append('photo', file as unknown as Blob);
    form.append('hint', hint);
    return request<Upload>('/api/posts/photo', { method: 'POST', form, timeoutMs: 120_000 });
  },
  /** One video per post, up to the server's limit; the answer has its poster frame's size and the file's time and place. */
  uploadVideo(file: PickedFile, hint: string): Promise<Upload> {
    const form = new FormData();
    form.append('video', file as unknown as Blob);
    form.append('hint', hint);
    return request<Upload>('/api/posts/video', { method: 'POST', form, timeoutMs: 15 * 60_000 });
  },
  deletePhoto(id: string) {
    return request(`/api/posts/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async create(draft: PostDraft): Promise<Post> {
    return toPost((await request<{ item: Partial<Post> }>('/api/posts', { method: 'POST', body: { ...draft, count: 1 } })).item);
  },
  async update(id: string, draft: PostDraft & { count: number }): Promise<Post> {
    return toPost((await request<{ item: Partial<Post> }>(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: draft })).item);
  },
  async conditions(q: { lat: number; lon: number; time: string; water: string }): Promise<Moment> {
    const qs = `lat=${q.lat}&lon=${q.lon}&time=${encodeURIComponent(q.time)}&water=${encodeURIComponent(q.water)}`;
    return (await request<{ conditions?: Moment }>(`/api/posts/conditions?${qs}`)).conditions ?? {};
  },
  /** Identify a fish without keeping the photo or making a post (copilot/fish_id.py). */
  identify(file: PickedFile): Promise<FishGuess> {
    const form = new FormData();
    form.append('photo', file as unknown as Blob);
    return request<FishGuess>('/api/fish/identify', { method: 'POST', form, timeoutMs: 120_000 });
  },
  remove(id: string) {
    return request(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
