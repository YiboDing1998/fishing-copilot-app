import { request } from './client';

/** The server's build label, for Settings > About (GET /api/health needs no sign-in). */
export async function serverVersion(): Promise<string> {
  return (await request<{ version?: string }>('/api/health')).version ?? '';
}
