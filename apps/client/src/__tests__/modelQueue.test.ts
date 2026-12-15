import { describe, expect, it } from 'vitest';
import { LOAD_CONCURRENCY, runQueue } from '../models/queue';

const ids = Array.from({ length: 20 }, (_, i) => `m${i}`);
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('runQueue', () => {
  it('caps concurrency at 6 and runs every id', async () => {
    expect(LOAD_CONCURRENCY).toBe(6);
    const pending: (() => void)[] = [];
    let inFlight = 0;
    let peak = 0;
    const seen: string[] = [];
    const task = (id: string) => {
      seen.push(id);
      peak = Math.max(peak, ++inFlight);
      return new Promise<void>((resolve) => pending.push(() => { inFlight--; resolve(); }));
    };
    const done = runQueue(ids, task, { concurrency: LOAD_CONCURRENCY, retries: 1, onFailed: () => undefined });
    await tick();
    expect(inFlight).toBe(6);
    while (pending.length > 0) {
      pending.shift()!();
      await tick();
    }
    await done;
    expect(peak).toBe(6);
    expect(seen).toEqual(ids);
  });

  it('retries a failing id once and succeeds without reporting it', async () => {
    const calls = new Map<string, number>();
    const failed: string[] = [];
    const task = (id: string) => {
      calls.set(id, (calls.get(id) ?? 0) + 1);
      return id === 'm1' && calls.get(id) === 1 ? Promise.reject(new Error('blip')) : Promise.resolve();
    };
    await runQueue(['m0', 'm1', 'm2'], task, { concurrency: 2, retries: 1, onFailed: (id) => failed.push(id) });
    expect(calls.get('m1')).toBe(2);
    expect(failed).toEqual([]);
  });

  it('reports an id that fails twice once and finishes the rest', async () => {
    const calls = new Map<string, number>();
    const failed: string[] = [];
    const done: string[] = [];
    const task = (id: string) => {
      calls.set(id, (calls.get(id) ?? 0) + 1);
      if (id === 'm1') return Promise.reject(new Error('dead'));
      done.push(id);
      return Promise.resolve();
    };
    await runQueue(['m0', 'm1', 'm2', 'm3'], task, { concurrency: 2, retries: 1, onFailed: (id) => failed.push(id) });
    expect(calls.get('m1')).toBe(2);
    expect(failed).toEqual(['m1']);
    expect(done.sort()).toEqual(['m0', 'm2', 'm3']);
  });

  it('resolves immediately for no ids', async () => {
    await expect(runQueue([], () => Promise.resolve(), { concurrency: 6, retries: 1, onFailed: () => undefined })).resolves.toBeUndefined();
  });
});
