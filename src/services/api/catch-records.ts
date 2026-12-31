/** The private half of one of my catches: how it was fished, in my words, and the trip it belongs to (server docs/API_CATCH_LOOP.md). */
import { request } from './client';

export type Learning = {
  /** What was said or typed, word for word; the server picks the fields below out of it. */
  transcript: string;
  /** ISO with the zone of the catch. */
  started_at: string | null;
  ended_at: string | null;
  gear_text: string | null;
  bait_text: string | null;
  depth_min_ft: number | null;
  depth_max_ft: number | null;
  private_note: string | null;
  kept: 'kept' | 'released' | null;
  /** waiting_quota and failed: the words are kept, sending them again tries again. */
  parse_status: 'parsing' | 'done' | 'failed' | 'waiting_quota' | null;
};
/** Only what is sent changes; null empties a field. A field sent counts as the angler's own and is not replaced by what was said. */
export type LearningInput = Partial<Omit<Learning, 'parse_status'>>;
export const TRANSCRIPT_MAX = 6000;

/** A followed trip a catch may belong to, for the angler to confirm. */
export type CatchTrip = { conversation_id: string; plan_job_id?: string; water: string; state?: string; species: string; date: string };
export type CatchRecord = { learning: Learning | null; trips: CatchTrip[] };

const path = (id: string) => `/api/v1/me/catch-records/${encodeURIComponent(id)}`;
const record = (raw: { record: { learning?: Learning | null; trips?: CatchTrip[] } }): CatchRecord => ({
  learning: raw.record.learning ?? null,
  trips: raw.record.trips ?? [],
});

export const catchRecordsApi = {
  async get(id: string): Promise<CatchRecord> {
    return record(await request(path(id)));
  },
  async setLearning(id: string, body: LearningInput): Promise<CatchRecord> {
    return record(await request(`${path(id)}/learning`, { method: 'PUT', body }));
  },
  /** Tie to the selected plan, or untie only the version the angler saw. Older records may lack a plan ID. */
  async setTrip(id: string, conversation_id: string | null, plan_job_id?: string): Promise<CatchRecord> {
    return record(await request(`${path(id)}/trip`, { method: 'PUT', body: { conversation_id, plan_job_id: plan_job_id || undefined } }));
  },
};
