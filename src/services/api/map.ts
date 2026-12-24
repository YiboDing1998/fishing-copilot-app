/** What the map page (features/map/page.ts) reads from the server, made with the app's session. */
import { ApiError, request, serverUrl } from './client';

const READS = /^\/api\/(config\/map|map\/[\w/]+)(\?[^#]*)?$/;
const PHOTO = /^\/api\/posts\/photos\/[\w-]+(\?thumb=1)?$/;

export type MapAnswer = { status: number; data: unknown };

/** The page may read the map's own data and catch photos, nothing else. A failed read is an answer too. */
export async function mapRead(path: string): Promise<MapAnswer> {
  if (PHOTO.test(path)) return { status: 200, data: await photoData(path).catch(() => null) };
  if (!READS.test(path)) return { status: 403, data: {} };
  return request<unknown>(path).then(
    (data) => ({ status: 200, data }),
    (e: Error) => ({ status: (e instanceof ApiError && e.status) || 503, data: { error: e.message } }),
  );
}

/** A photo as a data: address: the page has no session to load it by its own address. */
async function photoData(path: string): Promise<string | null> {
  const r = await fetch(serverUrl(path) as string, { credentials: 'include' });
  if (!r.ok) return null;
  const blob = await r.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
