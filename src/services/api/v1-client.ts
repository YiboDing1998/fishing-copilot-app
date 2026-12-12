/**
 * HTTP client for the map and community service: the FastAPI backend (integration/dev of
 * LuyangG42/fishing-copilot-v2), mounted at /v1 on its own host.
 *
 * Only its public reads are used for now (map lists, water pages, feeds, posts, comments). Its accounts are
 * separate from the Flask server's cookie sign-in, so nothing here signs the app out, and writes (likes,
 * comments, posts) wait until the two sign-ins are joined.
 * Errors arrive as `{error: {code, message}}` and become ApiError.
 */
import { currentLanguage } from '@/i18n';
import { prefs } from '@/storage';
import { ApiError } from './api-error';

const BASE_URL = (process.env.EXPO_PUBLIC_COMMUNITY_API_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 20_000;
const DEVICE_KEY = 'device.id';

export const communityConfigured = BASE_URL.length > 0;

/** Names this install to the recommended feed while signed out, so it does not repeat posts already seen. */
function deviceId(): string {
  let id = prefs.get(DEVICE_KEY);
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    prefs.set(DEVICE_KEY, id);
  }
  return id;
}

export type Page = { next_cursor: string | null; has_more: boolean };
export type Paged<T> = { data: T[]; page: Page };
type Query = Record<string, string | number | boolean | null | undefined>;

export function query(params: Query): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

export async function v1<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (!communityConfigured) throw new ApiError('community.notConnected', 0, 'not_configured');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  signal?.addEventListener('abort', () => controller.abort());
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/v1${path}`, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': currentLanguage() === 'zh' ? 'zh-CN' : 'en-US',
        'X-Device-Id': deviceId(),
      },
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      signal?.aborted ? 'Cancelled.' : 'Could not reach the server. Check your connection and try again.',
      0,
      signal?.aborted ? 'cancelled' : 'network',
    );
  } finally {
    clearTimeout(timer);
  }
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = ((data ?? {}) as { error?: { code?: unknown; message?: unknown } }).error ?? {};
    throw new ApiError(
      typeof error.message === 'string' && error.message ? error.message : `Request failed (${response.status})`,
      response.status,
      typeof error.code === 'string' ? error.code : undefined,
    );
  }
  return data as T;
}
