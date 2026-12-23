import { request } from './client';

/** What the pond can show. The server turns the forecast's weather code into one of these (copilot/sky_routes.py). */
export const SKY_KINDS = ['clear', 'cloudy', 'rain', 'snow'] as const;
export type SkyKind = (typeof SKY_KINDS)[number];

/** The sky where the angler is: the weather this hour, and today's sunrise and sunset there as times in ms. */
export type SkyNow = { kind: SkyKind; sunrise: number | null; sunset: number | null };

type ServerSky = { located?: boolean; kind?: string; sunrise?: string | null; sunset?: string | null };

const time = (stamp: string | null | undefined) => {
  const ms = Date.parse(stamp ?? '');
  return Number.isFinite(ms) ? ms : null;
};

export const skyApi = {
  /**
   * The sky at the rough location the server keeps for reminders (sent when Echo opens; this call sends none).
   * null when the server has no location for this account, or names a sky this app version has no picture for.
   */
  async now(): Promise<SkyNow | null> {
    const raw = await request<ServerSky>('/api/v1/me/sky');
    const kind = SKY_KINDS.find((k) => k === raw.kind);
    if (raw.located !== true || !kind) return null;
    const sunrise = time(raw.sunrise);
    const sunset = time(raw.sunset);
    // Sun times count only as a pair (none in the polar day or night).
    return sunrise !== null && sunset !== null ? { kind, sunrise, sunset } : { kind, sunrise: null, sunset: null };
  },
};
