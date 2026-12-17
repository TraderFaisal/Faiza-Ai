export interface BoundedTaskQueue {
  enqueue: (task: () => Promise<void>) => void;
  clearPending: () => void;
  getActiveCount: () => number;
  getPendingCount: () => number;
}

/**
 * Limits parallel async tasks (e.g., streaming TTS sentence prefetches)
 * so long responses do not burst dozens of simultaneous API requests.
 */
export function createBoundedTaskQueue(maxConcurrent = 2): BoundedTaskQueue {
  const limit = Math.max(1, Math.floor(maxConcurrent));
  let active = 0;
  let cleared = false;
  const pending: Array<() => Promise<void>> = [];

  const pump = () => {
    while (!cleared && active < limit && pending.length > 0) {
      const next = pending.shift();
      if (!next) break;
      active += 1;
      Promise.resolve()
        .then(() => next())
        .catch(() => {})
        .finally(() => {
          active = Math.max(0, active - 1);
          if (!cleared) {
            pump();
          }
        });
    }
  };

  return {
    enqueue: (task: () => Promise<void>) => {
      if (cleared) return;
      pending.push(task);
      pump();
    },
    clearPending: () => {
      cleared = true;
      pending.length = 0;
    },
    getActiveCount: () => active,
    getPendingCount: () => pending.length,
  };
}
