import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from './server';

// Builds the client with the E2E-only hooks (VITE_E2E=1) into packages/e2e/.build/client, never apps/client/dist,
// then serves it. turbo is bypassed on purpose: its strict env mode would drop VITE_E2E.

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');

function run(args: string[], env: NodeJS.ProcessEnv): void {
  execFileSync('pnpm', args, { cwd: repoRoot, env, stdio: 'inherit' });
}

/** Build the E2E client and return its output directory. */
export function buildE2eClient(): string {
  const outDir = resolve(here, '../.build/client');
  const env = { ...process.env, VITE_E2E: '1' };
  run(['--filter', '@gape/shared', 'build'], env);
  run(['--filter', '@gape/client', 'exec', 'vite', 'build', '--outDir', outDir, '--emptyOutDir'], env);
  return outDir;
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const server = await startStaticServer(buildE2eClient());
  process.env.E2E_BASE_URL = server.url;
  return () => server.close();
}
