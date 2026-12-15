import type { Page } from '@playwright/test';

// A frame-gap and long-task recorder that lives in the page. It runs from document start, keeps every
// requestAnimationFrame gap and every long task with its timestamp, and the helpers below read the slice
// that fell inside one window.

export interface FrameWindow {
  /** Time between consecutive animation frames inside the window, ms. */
  gaps: number[];
  /** Long task durations inside the window, ms. */
  longTasks: number[];
}

interface PageRecorder {
  frames: [number, number][];
  tasks: [number, number][];
  mark: number;
}

/** Install the recorder before any page script runs. */
export async function installFrameRecorder(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const rec: PageRecorder = { frames: [], tasks: [], mark: 0 };
    (window as unknown as { __frameRec: PageRecorder }).__frameRec = rec;
    let last = performance.now();
    const tick = (now: number): void => {
      rec.frames.push([now, now - last]);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const seen = (list: PerformanceObserverEntryList): void => {
      for (const e of list.getEntries()) rec.tasks.push([e.startTime, e.duration]);
    };
    new PerformanceObserver(seen).observe({ entryTypes: ['longtask'] });
  });
}

/** Start a measurement window now. */
export async function markWindow(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { __frameRec: PageRecorder }).__frameRec.mark = performance.now();
  });
}

/** Frames and long tasks recorded in the `ms` after the last mark; waits for the window to elapse first. */
export async function readWindow(page: Page, ms: number): Promise<FrameWindow> {
  return page.evaluate(async (span) => {
    const rec = (window as unknown as { __frameRec: PageRecorder }).__frameRec;
    const wait = rec.mark + span - performance.now();
    if (wait > 0) await new Promise((done) => setTimeout(done, wait));
    const inside = (t: number): boolean => t >= rec.mark && t <= rec.mark + span;
    return {
      gaps: rec.frames.filter(([t]) => inside(t)).map(([, gap]) => gap),
      longTasks: rec.tasks.filter(([t]) => inside(t)).map(([, duration]) => duration),
    };
  }, ms);
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

export function worst(values: number[]): number {
  return values.length ? Math.max(...values) : 0;
}
