import { request } from './client';

/** What is left of the usage allowance (server copilot/quota.py). enforced false: only counted, nothing is refused. */
export type Quota = { remaining_percent: number; plans_left: number; unlimited: boolean; enforced: boolean };
export type Activity = 'dashboard' | 'tab_update';

export const quotaApi = {
  left(): Promise<Quota> {
    return request('/api/quota');
  },
  /** The share of the allowance an action is expected to take; a plan includes its rig picture. */
  async estimate(activity: Activity): Promise<number> {
    const images = activity === 'dashboard' ? 1 : 0;
    return (await request<{ percent: number }>(`/api/quota/estimate?activity=${activity}&images=${images}`)).percent;
  },
};
