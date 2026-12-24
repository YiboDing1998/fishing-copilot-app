import { request } from './client';
import type { PlanTab } from './plan-types';

/**
 * What is left of the usage allowance (server docs/QUOTA.md). enforced false: only counted. status says what stops a new
 * plan; safety_limit (a lot spent in one day) can stop one even when nothing is enforced.
 */
export type QuotaStop = 'signup_required' | 'subscription_required' | 'safety_limit';
export type Quota = {
  remaining_percent: number;
  plans_left: number;
  unlimited: boolean;
  enforced: boolean;
  status: 'ok' | QuotaStop;
};
/** A membership on offer. dashboards: about how many full plans it covers. The numbers are the server's and may change. */
export type MembershipPlan = { id: string; price_usd: number; days: number; dashboards: number };
export type Activity = 'dashboard' | 'tab_update';

export const quotaApi = {
  left(): Promise<Quota> {
    return request('/api/quota');
  },
  async memberships(): Promise<MembershipPlan[]> {
    return (await request<{ plans: MembershipPlan[] }>('/api/subscription')).plans;
  },
  /** The share of the allowance an action is expected to take; a plan and a new rig include the rig picture. */
  async estimate(activity: Activity, tabs: PlanTab[] = []): Promise<number> {
    const images = activity === 'dashboard' || tabs.includes('setup') ? 1 : 0;
    return (await request<{ percent: number }>(`/api/quota/estimate?activity=${activity}&tabs=${tabs.join(',')}&images=${images}`)).percent;
  },
};
