import { request, serverUrl } from './client';

/** Pictures sent to Echo (server docs/S4_INPUTS.md): uploaded one by one, then named in the message by their ids. */
export const MAX_PICTURES = 9;

export const echoPicturesApi = {
  async upload(photo: Blob): Promise<string> {
    const form = new FormData();
    form.append('photo', photo);
    return (await request<{ id: string }>('/api/echo/pictures', { method: 'POST', form, timeoutMs: 120_000 })).id;
  },
  /** The pictures of a conversation, by the message (its job) they were sent with. */
  async sent(conversationId: string): Promise<Record<string, string[]>> {
    const { items } = await request<{ items: { id: string; job_id: string; place: number }[] }>(
      `/api/echo/pictures?conversation_id=${encodeURIComponent(conversationId)}`,
    );
    const byJob: Record<string, string[]> = {};
    [...items]
      .sort((a, b) => a.place - b.place)
      .forEach((p) => (byJob[p.job_id] ??= []).push(serverUrl(`/api/echo/pictures/${encodeURIComponent(p.id)}?size=thumb`) ?? ''));
    return byJob;
  },
};
