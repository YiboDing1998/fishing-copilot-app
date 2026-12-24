import { request } from './client';

/**
 * What is left of the usage allowance (server docs/QUOTA.md). enforced false: only counted. status says what stops a new
 * plan; safety_limit (a lot spent in one day) can stop one even when nothing is enforced.
 */
export type Quota = {
  remaining_percent: number;
  plans_left: number;
  unlimited: boolean;
  enforced: boolean;
  status: 'ok' | 'signup_required' | 'subscription_required' | 'safety_limit';
};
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
