import type { JobEvent } from '@/services/api/plan-types';

/** What Echo can be doing while it answers; the words are in the language files (chat.step). */
const KEYS = ['pictures', 'look_up', 'web_search', 'rules', 'conditions', 'reports', 'rig', 'act', 'check_rules', 'write'] as const;
export type ChatStep = { key: 'understand' | 'think' | (typeof KEYS)[number]; detail: string; done: boolean };

const MOST = 6;

/**
 * The steps of an answer being made, from the job's events: the server writes `echo.<key>` when a step starts and
 * `echo.<key>.done` when it ends. Only what an event says is shown, and a step is ticked only by its own end (it ended, not that it found something). Between
 * two steps the model is at work, which is the line `think`. A step this version does not know is left out.
 */
export function chatSteps(events: JobEvent[]): ChatStep[] {
  const steps: ChatStep[] = [];
  for (const { stage, message } of events) {
    const [, name, end] = /^echo\.([a-z_]+?)(\.done)?$/.exec(stage) ?? [];
    const key = KEYS.find((k) => k === name);
    if (!key) continue;
    if (end) {
      // Two of a kind can run at the same time: the one with the same detail ends, else the oldest still open. A web
      // search only says what it looked for when it ends.
      const open = steps.filter((s) => s.key === key && !s.done);
      const step = open.find((s) => s.detail === message) ?? open[0];
      if (step) Object.assign(step, { done: true, detail: step.detail || message });
    } else steps.push({ key, detail: message, done: false });
  }
  const started = steps.length > 0 || events.some((e) => e.message === 'Thinking');
  const idle = started && steps.every((s) => s.done);
  return [
    { key: 'understand', detail: '', done: started } as ChatStep,
    ...steps.slice(-MOST),
    ...(idle ? [{ key: 'think', detail: '', done: false } as ChatStep] : []),
  ];
}
