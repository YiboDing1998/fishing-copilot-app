/** Community feed, posts and comments of the community service (backend doc 6). Public reads only. */
import type { SpeciesSummary, WaterKind } from './map';
import { query, v1, type Paged } from './v1-client';

export type UserSummary = { id: string; handle: string; display_name: string; avatar_url: string | null };
export type FeedTab = 'recommend' | 'nearby';
export const FEED_TABS: FeedTab[] = ['recommend', 'nearby'];

export type PostCard = {
  id: string;
  author: UserSummary;
  title: string;
  cover: { url: string; width: number; height: number; blurhash: string | null } | null;
  media_count: number;
  water_name: string | null;
  species: SpeciesSummary | null;
  likes_count: number;
  published_at: string | null;
};

export type Media = { id: string; status: string; width: number | null; height: number | null; urls: { thumb?: string; feed?: string; full?: string } | null };

export type CatchBrief = {
  id: string;
  species: SpeciesSummary;
  length_cm: number | null;
  weight_g: number | null;
  caught_at: string;
  is_big_fish: boolean;
};

export type Post = {
  id: string;
  author: UserSummary;
  title: string | null;
  body: string;
  media: Media[];
  catches: CatchBrief[];
  water: { id: string; name: string; kind: WaterKind; state: string } | null;
  hashtags: string[];
  counts: { likes: number; comments: number; saves: number };
  published_at: string | null;
  created_at: string;
};

export type Comment = {
  id: string;
  author: UserSummary | null;
  body: string;
  status: 'published' | 'hidden' | 'removed';
  reply_to: UserSummary | null;
  counts: { likes: number; replies: number };
  replies_preview: Comment[];
  created_at: string;
};

export const communityApi = {
  feed(tab: FeedTab, opts: { cursor?: string | null; near?: { lat: number; lng: number } | null } = {}) {
    return v1<Paged<PostCard>>(`/feed${query({ tab, cursor: opts.cursor, lat: opts.near?.lat, lng: opts.near?.lng, limit: 20 })}`);
  },
  post(id: string) {
    return v1<Post>(`/posts/${encodeURIComponent(id)}`);
  },
  comments(id: string, cursor?: string | null) {
    return v1<Paged<Comment>>(`/posts/${encodeURIComponent(id)}/comments${query({ cursor })}`);
  },
};
