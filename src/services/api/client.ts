/**
 * HTTP client for the Fishing Copilot server (Flask, LuyangG42/fishing-copilot-v2).
 *
 * - Sign-in is the server's session cookie. Native fetch keeps it in the platform cookie store
 *   (NSHTTPCookieStorage / OkHttp), so nothing auth-related is stored by the app itself.
 * - Errors become ApiError with the server's `error` sentence, in the app's language (server-text).
 * - A 401 on any call except the sign-in calls means the session ended: the registered handler signs the app out.
 * - Accept-Language picks the language of species names in catalog, catch and card responses.
 */
import i18n, { currentLanguage } from '@/i18n';
import { serverText } from '@/i18n/server-text';
import { ApiError } from './api-error';

export { ApiError };

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const NO_SIGN_OUT_ON_401 = new Set(['/api/login', '/api/signup', '/api/account/delete']);
// The server answers a research start in well under a second and a long poll never happens; 20 s only catches a dead network.
const TIMEOUT_MS = 20_000;

let onUnauthorized: (() => void) | null = null;

/** A server path (photos, avatars) as a full URL for an image; full URLs and empty values pass through. */
export function serverUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  return /^https?:/.test(path) ? path : BASE_URL + path;
}

/** The auth store registers how to sign the app out when the server says the session is gone. */
export function registerUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** A multipart upload (photos); sent as is, without the JSON content type. */
  form?: FormData;
  signal?: AbortSignal;
  /** Longer than the default for uploads (a video can take minutes on a phone network). */
  timeoutMs?: number;
};

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS);
  options.signal?.addEventListener('abort', () => controller.abort());
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: {
        ...(options.form ? {} : { 'Content-Type': 'application/json' }),
        'Accept-Language': currentLanguage() === 'zh' ? 'zh-CN' : 'en-US',
        // The server logs the app the same way as the installed web app.
        'X-App-Mode': 'standalone',
      },
      body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: controller.signal,
    });
  } catch (err) {
    const timedOut = controller.signal.aborted && !options.signal?.aborted;
    throw new ApiError(
      options.signal?.aborted
        ? 'Cancelled.'
        : // In development the phone's own reason is added (12/14: an upload failed with only this line to go on).
          `${i18n.t('common.unreachable')}${__DEV__ ? ` [${timedOut ? 'timeout' : String(err)} ${options.method ?? 'GET'} ${path}]` : ''}`,
      0,
      options.signal?.aborted ? 'cancelled' : 'network',
    );
  } finally {
    clearTimeout(timer);
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    // A refused plan names its reason in quota.status, identifying a fish in quota, other refusals in code
    // (server docs/QUOTA.md, docs/API_CATCH_LOOP.md)
    const body = (data ?? {}) as { error?: unknown; code?: unknown; quota?: string | { status?: unknown } };
    const code = body.code ?? (typeof body.quota === 'string' ? body.quota : body.quota?.status);
    if (response.status === 401 && !NO_SIGN_OUT_ON_401.has(path)) onUnauthorized?.();
    throw new ApiError(
      typeof body.error === 'string' && body.error ? serverText(body.error) : i18n.t('common.requestFailed', { status: response.status }),
      response.status,
      typeof code === 'string' ? code : undefined,
    );
  }
  return data as T;
}
