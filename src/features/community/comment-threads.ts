import type { Comment } from '@/services/api/posts';

export type CommentThread = { root: Comment; replies: Comment[] };

/**
 * A post's comments as threads, in the order the server sent them (first-level comments most liked first, replies
 * oldest first). A reply whose first-level comment is not in the list is left out: it answers something the reader
 * is not shown.
 */
export function toThreads(comments: Comment[]): CommentThread[] {
  const threads: CommentThread[] = [];
  const byRoot = new Map<string, CommentThread>();
  for (const c of comments) {
    if (c.parent) continue;
    const thread = { root: c, replies: [] };
    threads.push(thread);
    byRoot.set(c.id, thread);
  }
  for (const c of comments) if (c.parent) byRoot.get(c.parent)?.replies.push(c);
  return threads;
}

/** The comments once one is deleted: a first-level comment takes its replies with it, as on the server. */
export function withoutComment(comments: Comment[], id: string): Comment[] {
  return comments.filter((c) => c.id !== id && c.parent !== id);
}
