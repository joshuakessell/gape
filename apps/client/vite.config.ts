import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// server.host exposes the dev server on the LAN so a real phone can load it
// (the Phase 0 "validate 60fps on real Android" deliverable).
// The test setup file keeps every test file rival-free unless it opts in.
export default defineConfig({
  plugins: [react()],
  server: { host: true },
  test: { setupFiles: ['./src/__tests__/vitestSetup.ts'] },
});
