// Stage-up rim pulse, shared by the hole mesh and the ground shader. A mutable
// singleton like holeState: read in useFrame, never React state.

/** The pulse falls linearly from 1 to 0 over this long. */
export const PULSE_SECONDS = 0.6;

export const stageFx = { pulse: 0 };

/** One pulse per stage-up: jump to 1, then decay. */
export function triggerPulse(): void {
  stageFx.pulse = 1;
}

/** Fall linearly toward 0; never below 0 and never rising. */
export function decayPulse(dt: number): void {
  stageFx.pulse = Math.max(0, stageFx.pulse - dt / PULSE_SECONDS);
}

export function resetStageFx(): void {
  stageFx.pulse = 0;
}
