---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
# Testing Patterns

**Analysis Date:** 2026-12-06

## Test Framework

**Runner:**
- Vitest 4.1 (`vitest` ^4.1.9 in `packages/shared/package.json`)
- Config: `packages/shared/vitest.config.ts`
- Only `packages/shared` has tests and a Vitest config. `apps/client`, `apps/server`, `packages/content`, `packages/tooling`, and `packages/e2e` have no test setup. `packages/e2e` and `packages/tooling` are placeholders (README only).

**Assertion Library:**
- Vitest built-in `expect` (imported from `vitest`).

**Coverage:**
- Provider: `@vitest/coverage-v8` (`packages/shared/package.json`).
- Included: `src/**/*.ts`. Excluded: `src/**/*.test.ts` and `src/index.ts`.
- Enforced thresholds (`packages/shared/vitest.config.ts`): lines 80, functions 80, branches 80, statements 80.

**Run Commands:**
```bash
pnpm --filter @gape/shared test              # Run all shared tests (vitest run)
pnpm --filter @gape/shared test:coverage     # Coverage with v8 thresholds
pnpm test                                    # Root: turbo run test across the workspace
pnpm test:coverage                           # Root: turbo run test:coverage
```
- Watch mode: not configured as a script. Use `pnpm --filter @gape/shared exec vitest` for watch mode.

## Test File Organization

**Location:**
- Separate directory: `packages/shared/src/__tests__/`. Tests are not co-located with source.

**Naming:**
- `<module>.test.ts` matching the source module name in `packages/shared/src/`: `swallow.test.ts` tests `swallow.ts`, `swallowStep.test.ts` tests `swallowStep.ts`, `vec2.test.ts` tests `vec2.ts`.
- The current suite has 9 files: `controls`, `footprint`, `growth`, `layout`, `movement`, `swallow`, `swallowStep`, `tiers`, `vec2`.

**Structure:**
```
packages/shared/src/
├── __tests__/
│   ├── swallow.test.ts      # tests ../swallow.ts
│   └── ...
├── swallow.ts
└── ...
```

**Import style in tests:** relative path with `.js` extension, matching the source module:
```typescript
import { describe, expect, it } from 'vitest';
import { classifySwallow } from '../swallow.js';
```

## Test Structure

**Suite Organization:**
```typescript
import { describe, expect, it } from 'vitest';
import { classifySwallow } from '../swallow.js';

const hole = { center: { x: 0, z: 0 }, r: 2 };

describe('classifySwallow', () => {
  it('swallows a prop whose footprint fits fully inside the hole', () => {
    expect(classifySwallow(hole, { center: { x: 0, z: 0 }, footprintRadius: 0.5, topple: false })).toBe('swallow');
  });
  // ...
});
```
- One `describe` per exported function or module. The top-level `describe` name is the function name (`classifySwallow`) or module name (`growth`).
- `it` titles are full sentences describing behavior and boundary: `'topples a tall prop the hole only partly underlaps'`, `'never advances past the final tier'`.
- Shared fixtures are declared at module scope (`const hole = ...`) and inlined per test where the input is the point of the test.

**Patterns:**
- Setup: inline object literals or small helper calls (`initialGrowth(1.5)`) inside each test. No `beforeEach` in the current suite.
- Teardown: none required; the code under test is pure.
- Assertion: prefer exact matchers. `toBe` for primitives and string verdicts, `toEqual` for object shapes (`expect(s).toEqual({ radius: 1.5, score: 0, tier: 0, eatenThisTier: 0 });` in `packages/shared/src/__tests__/growth.test.ts`), `toBeGreaterThan` for monotonic properties.
- Loop-driven state tests advance state in a `for` loop and assert the final state (`packages/shared/src/__tests__/growth.test.ts`).

**Test style for geometry and physics:**
- Cover the boundary cases explicitly: fully inside, partly overlapping, fully outside, far away. See `packages/shared/src/__tests__/swallow.test.ts`.
- Assert on categorical outcomes rather than floats where possible; use `toBeCloseTo` when a float is required.

## Mocking

**Framework:** None in use. No `vi.mock`, `vi.fn`, or `vi.spyOn` calls exist in the current suite.

**Patterns:**
- Not applicable yet. The shared logic is pure and takes all inputs as arguments, so mocks are not needed.
- When a test needs a time-dependent or randomized input, pass it as a parameter instead of mocking a global. Follow the existing style of `clampDt(rawDt, MAX_DT)` in `packages/shared/src/movement.ts`.

**What to Mock:**
- Browser or Three.js objects in client code, if client tests are added later (no client test harness exists yet).
- Colyseus `Room` and `Client` objects in `apps/server/src/rooms/MatchRoom.ts`, once the server has tests.

**What NOT to Mock:**
- Pure functions in `packages/shared/src/`. Test them directly with real inputs.
- Shared constants and tier tables (`packages/shared/src/tiers.ts`).

## Fixtures and Factories

**Test Data:**
- Inline literals and small factory functions. Example from `packages/shared/src/__tests__/swallow.test.ts`:
```typescript
const hole = { center: { x: 0, z: 0 }, r: 2 };
classifySwallow(hole, { center: { x: 2, z: 0 }, footprintRadius: 0.5, topple: true });
```
- Use `Vec2` objects `{ x, z }` (not `{ x, y }`) for positions; the ground plane uses `x` and `z` only (`packages/shared/src/vec2.ts`).

**Location:**
- No separate fixtures directory. Keep fixtures in the test file that uses them.
- `packages/content/` is reserved for the asset manifest (README placeholder); it does not contain test fixtures.

## Coverage

**Requirements:** 80% minimum for lines, functions, branches, and statements, enforced by Vitest thresholds in `packages/shared/vitest.config.ts`. Coverage is only measured for `packages/shared/src`.

**View Coverage:**
```bash
pnpm --filter @gape/shared test:coverage
```

**Scope gaps:** Coverage does not include `apps/client` or `apps/server`. The client has no tests; the server is a compile-only stub.

## Test Types

**Unit Tests:**
- All current tests are unit tests of pure functions in `packages/shared/src/`.
- Development method is TDD, stated in `docs/plans/phase-0.md`: write tests and throwing stubs first, see RED, then implement to GREEN, then validate.
- Shared logic is the place where new behavior should be tested first.

**Integration Tests:**
- Not present. No test exercises the client-to-shared or server-to-shared boundary.

**E2E Tests:**
- Not used. `packages/e2e/` is a placeholder with a README only.

**Manual validation:**
- The Phase 0 deliverable includes a 60fps check on a real Android device via the LAN URL from Vite (`apps/client/vite.config.ts`, `server.host: true`), and the drei `<Stats>` overlay in `apps/client/src/App.tsx`. This is manual, not automated.

## Common Patterns

**Async Testing:**
- No async tests exist. If one is needed, use `async () => { await ... }` inside `it`, and `await expect(promise).resolves` / `.rejects`, which are standard Vitest matchers.

**Error Testing:**
- No throw-based tests exist, since shared logic returns values instead of throwing. For a function that must throw, use:
```typescript
expect(() => fn(badInput)).toThrow();
```
- Prefer testing the returned verdict or clamped value, consistent with the rest of `packages/shared/src/`.

**Boundary and invariant tests:**
- Assert monotonicity (`itemsToGrowAt(2) > itemsToGrowAt(1)`) and saturation (`never advances past the final tier` in `packages/shared/src/__tests__/growth.test.ts`).

## Adding a New Test

1. Create `packages/shared/src/__tests__/<module>.test.ts`.
2. Import from `'../<module>.js'` and `'vitest'`.
3. Write failing `describe`/`it` cases first, run `pnpm --filter @gape/shared test`, then implement.
4. Export the new module from `packages/shared/src/index.ts` if it is public.
5. Confirm coverage stays at or above 80% with `pnpm --filter @gape/shared test:coverage`.

---

*Testing analysis: 2026-12-06*
