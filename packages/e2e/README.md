# @gape/e2e

Browser checks for Phase 5's load and transition goals, run with Playwright against a production-style build of the
client. They are **not** part of `pnpm test` or CI's default jobs: the package has no `test` script, only `test:e2e`.

## Run

```
pnpm test:e2e                                  # from the repo root: both specs
pnpm --filter @gape/e2e test:e2e titleInteractive   # one spec
```

The first command builds the client with the E2E hooks, serves it on `127.0.0.1` with gzip and runs Chromium. It takes
about a minute (the throttled load alone is about 20 s).

`@playwright/test` is pinned to exactly **1.63.0**, because it expects Chromium revision 1243. This container has that
revision under `/opt/pw-browsers` (`PLAYWRIGHT_BROWSERS_PATH`), so nothing is downloaded. On a fresh machine run
`pnpm --filter @gape/e2e exec playwright install chromium` once; do not bump the pin without checking which Chromium
revision the new version wants.

## What is measured

**`tests/titleInteractive.spec.ts`**: a 390x844 phone at 3x with touch, under DevTools-style Fast 4G (165 ms latency,
9 Mbit/s x 0.9, 4x CPU slowdown) and headless SwiftShader WebGL.

| Check | Threshold |
|-------|-----------|
| The Title's Play button is visible | within 3,000 ms of navigation |
| No `/models/` request starts before Play is visible | strict |
| The physics chunk (`rapier-*.js`) is requested before the first model | strict |
| Every model file is fetched | within 30 s asserted; 15 s is the phone target and is reported (see below) |
| Total model bytes on the wire | at most 8,000,000 |
| Every slot model becomes ready to draw, none failed | within 30 s of the last fetch |

**`tests/transitions.spec.ts`**: unthrottled, 390x844 at 1x. After the models are ready and the shader warm-up has run,
it walks Title, Play, Pause, Resume, Results, Play Again, Results, Back to Title. After each step it watches 500 ms:
no frame may take longer than 4x the steady median measured on the Title, and no long task may exceed 50 ms when the
steady median is at most 25 ms (otherwise long tasks are only reported). This is a smoke test on a software renderer,
not a frame-rate measurement; the real-phone frame-rate pass stays manual.

## Reading the output

Each number is printed (`E2E title/load numbers {...}`, `E2E transition [step] ...`) and attached to the test as an
annotation, so it shows in the Playwright report too. `modelsWithin15sTarget` says whether the 15 s phone target was met.
Headless SwiftShader renders every frame on the main thread's critical path (about 50 to 70 ms per frame even idle), which
slows the model fetch-and-decode queue to roughly 15 to 20 s; on a real GPU the earlier fetch-only spike took 2.9 s. The
asserted ceiling is therefore 30 s here. Set `E2E_MODELS_BUDGET_MS=15000` to enforce the target on a machine with a real GPU.

## How the build works

`src/globalSetup.ts` builds `@gape/shared`, then runs `vite build` for the client with `VITE_E2E=1` into
`packages/e2e/.build/client` (gitignored). `apps/client/dist` is never touched. With that flag set, the client loads
`apps/client/src/e2eHooks.ts`, which puts `endRoundNow`, `modelsReady` and `warmedUp` on `window` for the specs. A normal
`pnpm build` drops the hooks: the flag check is replaced at build time and the module never reaches the bundle.

`src/server.ts` sends the same `Cache-Control` rules as `apps/client/vercel.json`, so the throttled run measures what
players get.

## Cache headers (`apps/client/vercel.json`)

Files under `/models/` (named `<id>.<sha8>.glb`) and `/assets/` (Vite's hashed names) are cached for a year as
`immutable`; `/` and `/index.html` are `no-cache` so a deploy always serves fresh references. The file lives in `apps/client`
because the client is the static site; if the Vercel project's root directory is the repo root, move it there unchanged.
