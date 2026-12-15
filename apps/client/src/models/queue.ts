/** At most this many model fetches run at once (RESEARCH: the measured sweet spot on a phone connection). */
export const LOAD_CONCURRENCY = 6;

export interface QueueOptions {
  /** Tasks in flight at once. */
  concurrency: number;
  /** Extra attempts after the first failure. */
  retries: number;
  /** Called once per id that failed its last attempt; the rest of the queue carries on. */
  onFailed: (id: string, error: unknown) => void;
}

async function attempt(id: string, task: (id: string) => Promise<void>, retries: number): Promise<void> {
  try {
    await task(id);
  } catch (e) {
    if (retries <= 0) throw e;
    await attempt(id, task, retries - 1);
  }
}

/** Run `task` over `ids` in order with bounded concurrency; resolves when every id has succeeded or finally failed. */
export async function runQueue(ids: readonly string[], task: (id: string) => Promise<void>, options: QueueOptions): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < ids.length) {
      const id = ids[next++]!;
      await attempt(id, task, options.retries).catch((e: unknown) => options.onFailed(id, e));
    }
  };
  await Promise.all(Array.from({ length: Math.min(options.concurrency, ids.length) }, worker));
}
