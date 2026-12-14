# gape

Browser-based 3D multiplayer "hole eats the city" game (Hole.io × Katamari,
Diablo-style fixed iso camera). pnpm + turbo monorepo.

## Play it

```bash
pnpm install
pnpm dev:client
```

Open the Local URL Vite prints on desktop, or the Network URL on a phone on the
same Wi-Fi (`server.host` is enabled). The Title screen shows first: tap
**Play**, then steer the hole. On a phone, touch anywhere and drag: a floating
stick appears under your thumb (the in-game hint reads
"Drag anywhere to steer"). On desktop, use **WASD or arrow keys**. Swallow what fits before the
clock runs out, then pick **Play Again** or **Back to Title** on the
Results screen.

## Layout

```
apps/
  client/   Vite + React Three Fiber scene  (→ Vercel later)
  server/   Colyseus 0.17 stub              (→ Fly.io later; compile-only in P0)
packages/
  shared/   pure, TDD'd logic shared client+server  ⭐
  content/  asset-manifest placeholder (lands P1)
  tooling/  placeholder
  e2e/      placeholder
```

## Requirements

- Node 22 (engines allows >=20.19) · pnpm 10.27

## Commands

```bash
pnpm install                          # resolve the workspace
pnpm --filter @gape/shared test       # unit tests (TDD core)
pnpm --filter @gape/shared test:coverage
pnpm build                            # turbo: shared → client/server
pnpm typecheck
pnpm lint
pnpm dev:client                       # Vite dev server (LAN URL printed for phone testing)
pnpm dev:server                       # Colyseus stub
```

## Checks

CI runs these on every pull request, in this order:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm test:coverage   # enforces the 80% gate in @gape/shared
pnpm build
```

Making the CI check required for merging is a GitHub branch-protection setting
the repo owner enables.

## Roadmap (later phases)

P1 assets · P2 Colyseus authoritative tick + state sync · P3 lobby/matchmaking ·
P4 PvP/growth · P6 Rapier physics · P7 powerups.
