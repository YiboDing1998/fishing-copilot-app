import type { Job } from '@/services/api/plan-types';
import { planLinks } from './plan-links';

const answer = (state: Job['state']): Job => ({ id: 'e1', status: 'answered', state, events: [] });

describe('plan cards under an Echo answer', () => {
  it('shows one card for a plan Echo started and also linked in its text', () => {
    const job = answer({
      answer: 'Done: **[Lake Cunningham bank plan | Dec 13](#/c/d11e96a6)**, and the [rules](https://wdfw.wa.gov).',
      echo: { done: [{ text: 'New plan started', link: '#/c/d11e96a6' }] },
    });
    expect(planLinks(job)).toEqual([{ id: 'd11e96a6', text: 'New plan started' }]);
  });

  it('does not make a plan card from a post or profile link', () => {
    const job = answer({ answer: 'See [this catch](#/p/42) by [Mia](#/u/mia).', echo: { done: [{ text: 'Saved', link: '#/p/42' }] } });
    expect(planLinks(job)).toEqual([]);
  });
});
