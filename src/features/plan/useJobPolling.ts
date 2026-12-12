import { useEffect, useRef, useState } from 'react';
import { plansApi } from '@/services/api/plans';
import type { Job } from '@/services/api/plan-types';

const POLL_MS = 1500;
const ACTIVE = new Set(['queued', 'running']);

/**
 * Follows a running job: polls every 1.5 s while it is queued or running, then calls onFinish once.
 * Polling stops when the job ends, the id changes or the page closes. A failed poll is skipped (the next tick retries).
 */
export function useJobPolling(jobId: string | null, onFinish: (job: Job) => void) {
  const [job, setJob] = useState<Job | null>(null);
  // When this page first saw the job running; set with the first poll.
  const [started, setStarted] = useState(0);
  // A new job starts from nothing, with its own clock.
  const [current, setCurrent] = useState(jobId);
  if (current !== jobId) {
    setCurrent(jobId);
    setJob(null);
    setStarted(0);
  }
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (!jobId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      try {
        const next = await plansApi.job(jobId);
        if (!alive) return;
        if (!ACTIVE.has(next.status)) {
          finish.current(next);
          return;
        }
        setStarted((at) => at || Date.now());
        setJob(next);
      } catch {
        // A dropped poll (network blip) is retried on the next tick.
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [jobId]);

  return { job, started };
}
