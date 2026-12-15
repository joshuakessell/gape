// Per-round hole-vs-hole state for the HUD and Results: who swallowed the player, the latest
// swallow event, the final place. Plain module state like session's cue counters; session.ts
// publishes it and resets it. Kept out of session.ts to stay under the file size limit.
let swallowedByName: string | null = null;

/** Record which rival swallowed the player. */
export function noteSwallowedBy(name: string): void {
  swallowedByName = name;
}

/** The name of the rival that swallowed the player this round, or null. */
export function swallowedBy(): string | null {
  return swallowedByName;
}

/** Clear everything a round leaves behind; called from the session's single reset. */
export function resetHoleEvents(): void {
  swallowedByName = null;
}
