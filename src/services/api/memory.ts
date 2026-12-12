import { request } from './client';

export type MemoryItem = { id: number; category: string; fact: string; source: string; updated: number };
export type MemoryState = { enabled: boolean; items: MemoryItem[] };

const toState = (raw: Partial<MemoryState>): MemoryState => ({
  enabled: !!raw.enabled,
  items: Array.isArray(raw.items) ? raw.items : [],
});

/** "About you": what the app has learned about how the angler fishes (they can edit or delete all of it). */
export const memoryApi = {
  async list(): Promise<MemoryState> {
    return toState(await request('/api/memory'));
  },
  async add(fact: string): Promise<MemoryState> {
    return toState(await request('/api/memory', { method: 'POST', body: { fact } }));
  },
  async edit(id: number, fact: string): Promise<MemoryState> {
    return toState(await request(`/api/memory/${id}`, { method: 'PATCH', body: { fact } }));
  },
  async remove(id: number): Promise<MemoryState> {
    return toState(await request(`/api/memory/${id}`, { method: 'DELETE' }));
  },
  async setEnabled(enabled: boolean): Promise<MemoryState> {
    return toState(await request('/api/memory/settings', { method: 'POST', body: { enabled } }));
  },
  async forgetAll(): Promise<MemoryState> {
    return toState(await request('/api/memory/settings', { method: 'POST', body: { forget_all: true } }));
  },
};
