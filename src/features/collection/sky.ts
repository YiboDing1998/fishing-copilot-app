import type { SkyKind, SkyNow } from '@/services/api/sky';

/** The times of day the lake is rendered for, and the two skies each is rendered under. */
export type Phase = 'dawn' | 'day' | 'dusk' | 'night';
export type LookKey = `${Phase}-${'clear' | 'overcast'}`;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
// The renders: at dawn the first sun is on the peaks and the lake is still dim; at dusk the sky is pink and the lamps are on.
const DAWN = { before: 30 * MIN, after: 45 * MIN };
const DUSK = { before: 25 * MIN, after: 45 * MIN };

/**
 * The time of day at `now` for a sunrise and sunset (ms). Only their time of day counts, so sun times a few days old
 * (the phone's cache) still give the right answer.
 */
export function phaseAt(now: number, sunrise: number, sunset: number): Phase {
  const sinceDawn = (((now - sunrise + DAWN.before) % DAY) + DAY) % DAY;
  const daylight = (((sunset - sunrise) % DAY) + DAY) % DAY;
  if (sinceDawn < DAWN.before + DAWN.after) return 'dawn';
  if (sinceDawn < DAWN.before + daylight - DUSK.before) return 'day';
  if (sinceDawn < DAWN.before + daylight + DUSK.after) return 'dusk';
  return 'night';
}

/**
 * Which picture of the lake to show, and what falls from the sky. Without the server's answer (no location stored,
 * signed out of reach, server older than the sky endpoint) the lake follows the phone's clock under a clear sky, with
 * the sun up from 6:30 to 18:30.
 */
export function lookAt(now: number, sky: SkyNow | null | undefined): { look: LookKey; phase: Phase; falling: 'rain' | 'snow' | null } {
  const kind: SkyKind = sky?.kind ?? 'clear';
  let sunrise = sky?.sunrise;
  let sunset = sky?.sunset;
  if (sunrise == null || sunset == null) {
    sunrise = new Date(now).setHours(6, 30, 0, 0);
    sunset = sunrise + DAY / 2;
  }
  const phase = phaseAt(now, sunrise, sunset);
  return { look: `${phase}-${kind === 'clear' ? 'clear' : 'overcast'}`, phase, falling: kind === 'rain' || kind === 'snow' ? kind : null };
}
