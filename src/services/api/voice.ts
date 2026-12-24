import { request } from './client';

export type VoicePurpose = 'echo' | 'catch' | 'feedback';
export const MAX_SECONDS = 180;

export const voiceApi = {
  /** A recording as words, to check and send. The same request_id for a retry of the same recording is not paid for twice. */
  async transcribe(audio: Blob, purpose: VoicePurpose, request_id: string): Promise<string> {
    const form = new FormData();
    form.append('audio', audio);
    form.append('purpose', purpose);
    form.append('request_id', request_id);
    return (await request<{ text: string }>('/api/voice/transcribe', { method: 'POST', form, timeoutMs: 90_000 })).text;
  },
};
