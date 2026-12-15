---
last_mapped_commit: 1a9d2c5702b7d358e161dae78aa2a10d5f455df9
last_mapped_at: 2026-12-06
---
# External Integrations

**Analysis Date:** 2026-12-06

## Summary

The repository currently has no live external service integrations. There are no third-party API clients, no database drivers, no auth providers, no payment or analytics SDKs, and no outbound `fetch`, `XMLHttpRequest`, or WebSocket calls in source code. The only network surface is the Colyseus server stub, which listens but does not yet accept transports or handle messages. Planned integrations are listed below for reference only.

## APIs & External Services

**Third-party APIs:**
- Not detected. A repo-wide search of `apps/` and `packages/` found no `fetch(`, `XMLHttpRequest`, `WebSocket`, or hard-coded `https?://` endpoints in source.

**Game networking (internal, planned):**
- Colyseus 0.17 - Server framework for authoritative multiplayer rooms
  - SDK/Client: `@colyseus/core` 0.17.44 (server only, `apps/server/package.json`)
  - Room definition: `match` room bound to `apps/server/src/rooms/MatchRoom.ts` in `apps/server/src/index.ts`
  - Transport: none attached yet. `apps/server/src/index.ts` comments state P2 will add `@colyseus/ws-transport`.
  - Client SDK (`colyseus.js`): not installed. The client has no multiplayer connection code.
  - Auth: none

## Data Storage

**Databases:**
- Not detected. No ORM, query client, or database driver appears in any `package.json` or source file.

**File Storage:**
- Local filesystem only. The asset manifest package `packages/content` is a placeholder; assets are not yet loaded from disk or remote storage. Props are primitive geometry defined inline in `apps/client/src/content/manifest.ts`; real GLB assets are planned to swap in behind the same shape. No asset loader or remote fetch exists.

**Caching:**
- None. No Redis, memcached, or service-worker caching is configured. The client has no `localStorage` or `sessionStorage` usage.

## Authentication & Identity

**Auth Provider:**
- None. No login, session, token, or identity code exists. The server's `onJoin` in `apps/server/src/rooms/MatchRoom.ts` only logs `client.sessionId`. Lobby and matchmaking are planned for P3.

## Monitoring & Observability

**Error Tracking:**
- None. No Sentry, Bugsnag, or similar SDK is declared.

**Logs:**
- Plain `console.log` / `console.warn` / `console.error`:
  - Server: `apps/server/src/index.ts` (startup, invalid `PORT`), `apps/server/src/rooms/MatchRoom.ts` (room lifecycle)
- Client: development-only FPS overlay via drei `<Stats>` in `apps/client/src/App.tsx`, gated by `import.meta.env.DEV`

**Analytics:**
- None detected.

## CI/CD & Deployment

**Hosting:**
- Not configured in repo.
  - Client: planned for Vercel ("→ Vercel later" in `/home/claude/gape/README.md`). No `vercel.json` present.
  - Server: planned for Fly.io ("→ Fly.io later" in `/home/claude/gape/README.md`). No `fly.toml` or Dockerfile present.

**CI Pipeline:**
- None. No `.github/` directory or other CI config is present.

## Environment Configuration

**Required env vars:**
- `PORT` - Server listen port. Optional; defaults to `2567` when unset or invalid. Read in `apps/server/src/index.ts`. Documented in `/home/claude/gape/.env.example`.

**Client env vars:**
- None read. `import.meta.env.DEV` is a Vite built-in flag, not a configured variable.

**Secrets location:**
- No secrets are required or referenced. `.env` and `.env.*` are git-ignored (`/home/claude/gape/.gitignore`); only `.env.example` is tracked. No `.env` file exists in the repository. Keep any future credentials out of the tracked tree.

## Webhooks & Callbacks

**Incoming:**
- None. The server exposes only the Colyseus room listener on `PORT`; no HTTP routes are defined.

**Outgoing:**
- None.

## Dev-Time Network Access

- Vite dev server binds to all interfaces (`server: { host: true }` in `/home/claude/gape/apps/client/vite.config.ts`) so phones on the LAN can load the client. This is a local-network exposure, not an external integration.
- Package installation uses the npm registry through pnpm (`/home/claude/gape/pnpm-lock.yaml`).

---

*Integration audit: 2026-12-06*
