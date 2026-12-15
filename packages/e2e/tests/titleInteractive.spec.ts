import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page, type Request } from '@playwright/test';
import { applyFast4G, PHONE } from '../src/throttle';

// Throttled load on a phone profile: the Title must be playable fast, no model may compete with it, physics comes
// before the first model, and the whole city's models arrive in budget (ROADMAP Phase 5 criterion 3, MOB-04).

const TITLE_BUDGET_MS = 3_000;
const MODELS_TARGET_MS = 15_000;
// The 15 s phone target is reported on every run. The asserted ceiling is wider because headless SwiftShader keeps the
// main thread busy rendering (about 60 ms per frame even idle on the Title), which stretches the fetch-and-decode
// queue to 15 to 20 s here against a 2.9 s fetch-only spike on a real GPU. Set E2E_MODELS_BUDGET_MS=15000 on a
// machine with a real GPU to enforce the target itself.
const MODELS_BUDGET_MS = Number(process.env.E2E_MODELS_BUDGET_MS ?? 30_000);
const MODEL_BYTES_BUDGET = 8_000_000;

const indexPath = resolve(import.meta.dirname, '../../../apps/client/src/content/modelIndex.json');
const MODEL_COUNT = (JSON.parse(readFileSync(indexPath, 'utf8')) as { models: unknown[] }).models.length;

interface Timeline {
  physicsAt: number | null;
  modelRequestAt: number[];
  modelDoneAt: number[];
  modelBytes: number;
  sizeReads: Promise<void>[];
}

/** Record request starts and finishes (ms since t0) for the physics chunk and for every /models/ file. */
function watchRequests(page: Page, t0: () => number): Timeline {
  const line: Timeline = { physicsAt: null, modelRequestAt: [], modelDoneAt: [], modelBytes: 0, sizeReads: [] };
  page.on('request', (r: Request) => {
    if (/\/rapier[^/]*\.js/.test(r.url()) && line.physicsAt === null) line.physicsAt = Date.now() - t0();
    if (r.url().includes('/models/')) line.modelRequestAt.push(Date.now() - t0());
  });
  page.on('requestfinished', (r: Request) => {
    if (!r.url().includes('/models/')) return;
    line.modelDoneAt.push(Date.now() - t0());
    line.sizeReads.push(r.sizes().then((s) => void (line.modelBytes += s.responseBodySize)));
  });
  return line;
}

test('the Title is interactive fast on Fast 4G and models stream in after physics', async ({ browser }) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  await applyFast4G(context, page);
  const start = Date.now();
  const line = watchRequests(page, () => start);

  await page.goto(process.env.E2E_BASE_URL ?? '', { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Play' }).waitFor({ state: 'visible' });
  const titleInteractiveMs = Date.now() - start;

  await expect.poll(() => line.modelDoneAt.length, { timeout: MODELS_BUDGET_MS * 2, intervals: [250] }).toBe(MODEL_COUNT);
  await Promise.all(line.sizeReads);
  const firstModelMs = Math.min(...line.modelRequestAt);
  const lastModelMs = Math.max(...line.modelDoneAt);
  const numbers = {
    titleInteractiveMs,
    physicsRequestMs: line.physicsAt,
    firstModelMs,
    lastModelMs,
    modelBytes: line.modelBytes,
    modelsWithin15sTarget: lastModelMs <= MODELS_TARGET_MS,
  };
  for (const [type, description] of Object.entries(numbers)) test.info().annotations.push({ type, description: String(description) });
  console.log('E2E title/load numbers', JSON.stringify(numbers));

  expect(titleInteractiveMs).toBeLessThanOrEqual(TITLE_BUDGET_MS);
  expect(firstModelMs, 'no model is requested before Play is visible').toBeGreaterThanOrEqual(titleInteractiveMs);
  expect(line.physicsAt, 'the physics chunk is requested').not.toBeNull();
  expect(line.physicsAt ?? Infinity, 'physics is requested before the first model').toBeLessThan(firstModelMs);
  expect(lastModelMs, 'every model arrives in budget').toBeLessThanOrEqual(MODELS_BUDGET_MS);
  expect(line.modelBytes).toBeLessThanOrEqual(MODEL_BYTES_BUDGET);
  await context.close();
});
