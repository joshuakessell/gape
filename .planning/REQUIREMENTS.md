# Requirements: gape

**Defined:** 2026-12-06
**Core Value:** On a phone, a round of gape feels great: you swallow your way through a believable city, the hole grows through clear size stages, and the countdown pressure of hitting the next points benchmark keeps you playing.

## v1 Requirements

Requirements for the single-player phone demo. Each maps to roadmap phases.

### Foundation

- [x] **FND-01**: Game state (hole, props, score, timers) can be fully reset so a new round starts clean without reloading the page
- [x] **FND-02**: The hole's size has a single source of truth shared by rendering, swallowing and scoring
- [x] **FND-03**: CI runs lint, typecheck, unit tests and build on every pull request

### Round

- [x] **RND-01**: Player starts a round with a visible countdown timer
- [x] **RND-02**: Player sees the current points benchmark they must reach before the timer ends
- [x] **RND-03**: Reaching the benchmark extends the timer and sets a higher next benchmark
- [x] **RND-04**: When the timer reaches zero without hitting the benchmark, the round ends
- [x] **RND-05**: Round rules (timer lengths, benchmark curve, extensions) are pure, unit-tested logic in `@gape/shared`

### Growth & Swallowing

- [x] **GRW-01**: The hole advances through distinct size stages as it scores
- [x] **GRW-02**: Each prop belongs to a size class, and the hole can only swallow classes its current stage allows
- [x] **GRW-03**: Player gets clear feedback when the hole reaches a new stage
- [x] **GRW-04**: Props too big for the current stage visibly resist (wobble or block) instead of falling in

### Physics

- [x] **PHY-01**: Props are rigid bodies that rest, tip and tumble realistically
- [x] **PHY-02**: Props over the hole's opening fall into it under physics; props larger than the opening catch on the rim
- [x] **PHY-03**: Physics stays smooth on a mid-range phone with the full city loaded (sleeping/culling for distant bodies)

### City & Content

- [x] **CITY-01**: The play area is a city layout of roads, sidewalks, blocks, parks and buildings
- [x] **CITY-02**: Props are placed where they belong (lamps and benches on sidewalks, cars on roads, trees in parks, buildings on lots)
- [x] **CITY-03**: The city has wide prop variety across every size class, from litter up to buildings
- [x] **CITY-04**: Props use real 3D models from Joshua's generated asset packs, converted to web-ready, phone-sized assets
- [x] **CITY-05**: A documented pipeline adds new generated assets to the manifest

### Rival AI

- [x] **AI-01**: Several rival holes roam the city, seek props they can swallow and grow through stages
- [x] **AI-02**: Rival holes compete for the same props as the player
- [x] **AI-03**: A larger hole can swallow a smaller hole that fits inside it (player or rival)
- [x] **AI-04**: Rival behaviour is tunable (count, aggression, speed) and runs cheaply on a phone

### Menus & Flow

- [x] **UI-01**: Title screen with a clear Play button
- [x] **UI-02**: Player can pause and resume a round
- [x] **UI-03**: Results screen shows final score, stage reached and time survived, with Play Again
- [x] **UI-04**: In-round HUD shows timer, benchmark progress, score and stage, readable on a phone
- [x] **UI-05**: Screen transitions are smooth, with no frame hitches

### Mobile

- [x] **MOB-01**: Touch steering (drag or virtual stick) is the primary control and feels responsive
- [x] **MOB-02**: The game fits phone screens and handles orientation and safe areas
- [x] **MOB-03**: A full round holds a smooth frame rate on a mid-range phone
- [x] **MOB-04**: First load is fast on mobile data (compressed assets, progressive loading)

## v2 Requirements

Deferred. Tracked but not in the current roadmap.

### Multiplayer

- **MP-01**: Authoritative server tick and state sync (revive the parked `phase-2` branch)
- **MP-02**: Lobby and matchmaking
- **MP-03**: PvP between human players

### Polish

- **POL-01**: Sound effects and music
- **POL-02**: Powerups
- **POL-03**: Multiple city maps

## Out of Scope

| Feature | Reason |
|---------|--------|
| Godot rebuild | Decided to stay on the web stack (2026-12-06) |
| Desktop as a tuned target | Phones only for the demo |
| Edible city life (pedestrians, moving traffic) | AI in this demo means rival holes |
| Accounts, leaderboards, monetization | Not needed for a demo |

## Traceability

Filled in by the roadmap. Phase numbers are roadmap phases (restart at 1); the already-shipped Phase 0 and Phase 1 are outside this table.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FND-01 | Phase 1 | Complete |
| FND-02 | Phase 1 | Complete |
| FND-03 | Phase 1 | Complete |
| RND-01 | Phase 1 | Complete |
| RND-02 | Phase 1 | Complete |
| RND-03 | Phase 1 | Complete |
| RND-04 | Phase 1 | Complete |
| RND-05 | Phase 1 | Complete |
| UI-01 | Phase 1 | Complete |
| UI-02 | Phase 1 | Complete |
| UI-03 | Phase 1 | Complete |
| UI-04 | Phase 1 | Complete |
| MOB-01 | Phase 1 | Complete |
| MOB-02 | Phase 1 | Complete |
| PHY-01 | Phase 2 | Complete |
| PHY-02 | Phase 2 | Complete |
| GRW-01 | Phase 2 | Complete |
| GRW-02 | Phase 2 | Complete |
| GRW-03 | Phase 2 | Complete |
| GRW-04 | Phase 2 | Complete |
| CITY-01 | Phase 3 | Complete |
| CITY-02 | Phase 3 | Complete |
| CITY-03 | Phase 3 | Complete |
| PHY-03 | Phase 3 | Complete |
| AI-01 | Phase 4 | Complete |
| AI-02 | Phase 4 | Complete |
| AI-03 | Phase 4 | Complete |
| AI-04 | Phase 4 | Complete |
| CITY-04 | Phase 5 | Complete |
| CITY-05 | Phase 5 | Complete |
| MOB-03 | Phase 5 | Complete |
| MOB-04 | Phase 5 | Complete |
| UI-05 | Phase 5 | Complete |

**Coverage:** 33 v1 requirements, 33 mapped, 0 unmapped, 0 duplicated.

---
*Requirements defined: 2026-12-06*
