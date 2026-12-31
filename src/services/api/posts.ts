/** Community posts: feeds, a post, likes, comments, reports, my log (copilot/posts_routes.py, posts_social.py). */
import i18n from '@/i18n';
import type { LearningInput } from './catch-records';
import { request, serverUrl } from './client';
import type { QuotaStop } from './quota';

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
  conversation_id?: string;
  plan_job_id?: string;
  exact?: boolean;
  species_ai?: FishGuess;
  /** My own catch in the species catalog: choose = the name fits several fish, not_listed = none. */
  collection?: { status: 'in' | 'choose' | 'not_listed'; choices?: { code: string; name: string }[] } | null;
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

/** What the model saw on an uploaded photo (posts_media.identify); only offered, the angler confirms. */
export type FishGuess = { fish_visible?: boolean; species?: string; confidence?: number; alternatives?: string[] };
export type Upload = {
  id: string;
  width: number;
  height: number;
  guess: FishGuess;
  /** Why the fish was not identified, when the allowance is the reason; the photo is saved anyway. */
  quota?: QuotaStop | null;
  video?: boolean;
  duration?: number;
  meta?: { time?: string; lat?: number; lon?: number };
};
/** A file picked on the phone, as React Native's FormData takes it. */
/** A photo or video to send: a Blob with its file name (services/upload-file.ts makes one from a picked file). */
export type PickedFile = Blob;

/** The fields of a new or edited post (copilot/posts_routes.py post_create / post_edit). */
export type PostDraft = {
  conversation_id?: string;
  plan_job_id?: string;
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
/** client_id: one per draft, so that a second try never makes a second catch. learning: only the angler ever reads it. */
export type NewCatch = PostDraft & { client_id: string; tz: string; learning: LearningInput };

/** The weather, water, tide and moon at the hour and spot of a catch (copilot/catch_conditions.py). */
export type Moment = {
  weather?: { air_f?: number; sky?: string; wind_mph?: number; wind_from?: string; pressure_hpa?: number; pressure_trend?: string };
  water?: { water_temp_f?: number; flow_cfs?: number; level_ft?: number };
  tide?: { stage?: 'rising' | 'falling' };
  moon?: { phase: string; illumination: number };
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

/**
 * What the server saved. A new log of a plan must come back as that plan's, on the day that was sent. An edited one may
 * also come back with no plan at all: the server drops the link when the corrected day, water or state no longer fits the
 * plan, and saves the log all the same (catch_plan.check_edit). Any other plan than the one sent is not confirmed.
 */
function savedPost(item: Partial<Post> | undefined, draft: PostDraft, edited = false) {
  const samePlan = item?.plan_job_id === draft.plan_job_id && item?.conversation_id === draft.conversation_id;
  const noPlan = edited && !item?.plan_job_id;
  if (!item?.id || (draft.plan_job_id && (!(samePlan || noPlan) || item.fished_on !== draft.fished_on))) {
    throw new Error(i18n.t('log.unconfirmed'));
  }
  return toPost(item);
}

export function photoUrl(photo: PostPhoto, thumb = false): string | undefined {
  return serverUrl(`/api/posts/photos/${photo.id}${thumb ? '?thumb=1' : ''}`);
}

export const postsApi = {
  async feed(scope: FeedScope, at?: { lat: number; lon: number } | null): Promise<Post[]> {
    const where = scope === 'local' && at ? `&lat=${at.lat}&lon=${at.lon}` : '';
    return posts((await request<{ items?: unknown }>(`/api/posts/feed?scope=${scope}${where}`)).items);
  },
  /** Public posts of the anglers I follow. */
  async following(): Promise<Post[]> {
    return posts((await request<{ items?: unknown }>('/api/posts/following')).items);
  },
  async search(q: string): Promise<Post[]> {
    return posts((await request<{ items?: unknown }>(`/api/posts/search?q=${encodeURIComponent(q)}`)).items);
  },
  async mine(): Promise<Post[]> {
    return posts((await request<{ items?: unknown }>('/api/posts/mine')).items);
  },
  async get(id: string): Promise<Post> {
    return toPost((await request<{ item: Partial<Post> }>(`/api/posts/${encodeURIComponent(id)}`)).item);
  },
  /** A post's rig or note in a language (kept by the server per text). */
  async translate(id: string, part: 'rig' | 'note', language: 'en' | 'zh'): Promise<string> {
    return (await request<{ text?: string }>(`/api/posts/${encodeURIComponent(id)}/translate`, { method: 'POST', body: { part, language } })).text ?? '';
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
  /** Uploads one photo; the server keeps it unattached until a post takes it, and says what fish it sees when asked (that uses the allowance). */
  uploadPhoto(file: PickedFile, hint: string, identify: boolean): Promise<Upload> {
    const form = new FormData();
    form.append('photo', file);
    form.append('hint', hint);
    if (!identify) form.append('identify', '0');
    return request<Upload>('/api/posts/photo', { method: 'POST', form, timeoutMs: 120_000 });
  },
  /** One video per post, up to the server's limit; the answer has its poster frame's size and the file's time and place. */
  uploadVideo(file: PickedFile, hint: string, identify: boolean): Promise<Upload> {
    const form = new FormData();
    form.append('video', file);
    form.append('hint', hint);
    if (!identify) form.append('identify', '0');
    return request<Upload>('/api/posts/video', { method: 'POST', form, timeoutMs: 15 * 60_000 });
  },
  deletePhoto(id: string) {
    return request(`/api/posts/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  async create(draft: NewCatch): Promise<Post> {
    const result = await request<{ item: Partial<Post> }>('/api/posts', { method: 'POST', body: { ...draft, count: draft.skunk ? 0 : 1 } });
    return savedPost(result?.item, draft);
  },
  async update(id: string, draft: PostDraft & { count: number }): Promise<Post> {
    const result = await request<{ item: Partial<Post> }>(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: draft });
    return savedPost(result?.item, draft, true);
  },
  /** Which fish of the catalog it is, or 'none' of the ones offered. */
  async pickSpecies(id: string, species_code: string): Promise<Post> {
    return toPost((await request<{ item: Partial<Post> }>(`/api/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: { species_code } })).item);
  },
  async conditions(q: { lat: number; lon: number; time: string; water: string }): Promise<Moment> {
    const qs = `lat=${q.lat}&lon=${q.lon}&time=${encodeURIComponent(q.time)}&water=${encodeURIComponent(q.water)}`;
    return (await request<{ conditions?: Moment }>(`/api/posts/conditions?${qs}`)).conditions ?? {};
  },
  /** Identify a fish without keeping the photo or making a post (copilot/fish_id.py). */
  identify(file: PickedFile): Promise<FishGuess> {
    const form = new FormData();
    form.append('photo', file);
    return request<FishGuess>('/api/fish/identify', { method: 'POST', form, timeoutMs: 120_000 });
  },
  remove(id: string) {
    return request(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
