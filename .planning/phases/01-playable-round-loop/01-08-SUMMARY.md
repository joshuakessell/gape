---
phase: 01-playable-round-loop
plan: 08
subsystem: infra
tags: [ci, github-actions, eslint]
requires: []
provides:
  - "`pnpm lint` green from a clean checkout (.claude/** ignored)"
  - "GitHub Actions CI: install, lint, typecheck, test, coverage, build on every PR"
  - "README Play it and Checks sections"
affects: [all later plans verify with plain `pnpm lint`]
actuals:
  tasks: 2
  commits: 1
key-files:
  created: [.github/workflows/ci.yml]
  modified: [eslint.config.mjs, README.md]
key-decisions:
  - "Action SHAs re-verified with git ls-remote on 2026-12-14; all three unchanged from the plan."
requirements-completed: [FND-03]
coverage:
  - id: D1
    description: "pnpm lint passes from a clean checkout"
    requirement: FND-03
    verification:
      - kind: other
        ref: "pnpm lint && pnpm typecheck && pnpm test && pnpm test:coverage && pnpm build"
        status: pass
  - id: D2
    description: "CI / verify check runs on pull requests"
    requirement: FND-03
    verification:
      - kind: manual_procedural
        ref: "Open PR on GitHub, confirm CI / verify runs every step"
        status: unknown
---

# Plan 01-08 Summary: lint ignore, CI, README

`.claude/**` is ignored by ESLint, `.github/workflows/ci.yml` runs the five root checks on every pull request (read-only token, SHA-pinned actions, frozen lockfile), and the README now explains how to play and which checks run.

## Deviations

None. The README keeps its Commands and Roadmap sections, which the plan did not ask to change.
