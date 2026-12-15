import { expect, test, type Page } from '@playwright/test';
import { installFrameRecorder, markWindow, median, readWindow, worst } from '../src/frames';
import { PHONE } from '../src/throttle';

// Smoke test over every screen transition, after the models are ready and the shader warm-up has run: no frame in
// the 500 ms after a step may be longer than 4x the steady median (ROADMAP Phase 5 criterion 5, UI-05). This is a
// smoke check on headless SwiftShader, not a phone frame-rate measurement; that stays the manual end-of-phase pass.

const WINDOW_MS = 500;
const GAP_FACTOR = 4;
const LONG_TASK_MS = 50;
const FAST_MEDIAN_MS = 25;
const READY_MS = 30_000;

interface Hooks {
  endRoundNow(): void;
  modelsReady(): { ready: number; failed: number; total: number };
  warmedUp(): boolean;
}
type Step = { name: string; act: (page: Page) => Promise<void>; expectVisible: string };

const tap = (name: string) => async (page: Page) => page.getByRole('button', { name, exact: true }).tap();
const endRound = async (page: Page) => page.evaluate(() => (window as unknown as { __gape: Hooks }).__gape.endRoundNow());

const STEPS: Step[] = [
  { name: 'Title to Play', act: tap('Play'), expectVisible: 'Pause' },
  { name: 'Pause', act: tap('Pause'), expectVisible: 'Resume' },
  { name: 'Resume', act: tap('Resume'), expectVisible: 'Pause' },
  { name: 'Round end to Results', act: endRound, expectVisible: 'Play Again' },
  { name: 'Play Again', act: tap('Play Again'), expectVisible: 'Pause' },
  { name: 'Round end to Results (2)', act: endRound, expectVisible: 'Back to Title' },
  { name: 'Back to Title', act: tap('Back to Title'), expectVisible: 'Play' },
];

async function waitUntilReady(page: Page): Promise<void> {
  const hooks = (): Promise<boolean> =>
    page.evaluate(() => {
      const g = (window as unknown as { __gape?: Hooks }).__gape;
      const m = g?.modelsReady();
      return !!g && !!m && m.ready + m.failed === m.total && m.total > 0 && g.warmedUp();
    });
  await expect.poll(hooks, { timeout: READY_MS }).toBe(true);
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
}

test('every screen transition shows no hitch once models are ready and warmed up', async ({ browser }) => {
  const context = await browser.newContext({ ...PHONE, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await installFrameRecorder(page);
  await page.goto(process.env.E2E_BASE_URL ?? '');
  await waitUntilReady(page);

  await markWindow(page);
  const steady = median((await readWindow(page, 2_000)).gaps);
  test.info().annotations.push({ type: 'steadyMedianMs', description: steady.toFixed(1) });
  console.log(`E2E transition steady median ${steady.toFixed(1)} ms`);
  const limit = steady * GAP_FACTOR;

  for (const step of STEPS) {
    await markWindow(page);
    await step.act(page);
    const win = await readWindow(page, WINDOW_MS);
    await expect(page.getByRole('button', { name: step.expectVisible, exact: true })).toBeVisible();
    const gap = worst(win.gaps);
    const task = worst(win.longTasks);
    const description = `worst frame gap ${gap.toFixed(0)} ms (limit ${limit.toFixed(0)}), worst long task ${task.toFixed(0)} ms, ${win.gaps.length} frames`;
    test.info().annotations.push({ type: step.name, description });
    console.log(`E2E transition [${step.name}] ${description}`);
    expect.soft(gap, `${step.name}: frame gap`).toBeLessThanOrEqual(limit);
    if (steady <= FAST_MEDIAN_MS) expect.soft(task, `${step.name}: long task`).toBeLessThanOrEqual(LONG_TASK_MS);
  }
  await context.close();
});
