import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The repo root, two levels above the package directory. */
export const REPO_ROOT = resolve(PACKAGE_DIR, '..', '..');

export const DEFAULT_LIST = resolve(PACKAGE_DIR, 'assets.json');
export const DEFAULT_MODELS_DIR = resolve(REPO_ROOT, 'apps/client/public/models');
export const DEFAULT_INDEX = resolve(REPO_ROOT, 'apps/client/src/content/modelIndex.json');

/**
 * Relative CLI paths resolve against INIT_CWD (the directory pnpm was run from), because pnpm runs package
 * scripts from the package directory. INIT_CWD is only trusted inside a package script (npm_lifecycle_event is
 * set): a shell that merely inherited a stale INIT_CWD would otherwise resolve `--src ./raw` somewhere else.
 */
export function resolveCliPath(path: string): string {
  if (isAbsolute(path)) return path;
  const inScript = process.env.npm_lifecycle_event !== undefined;
  return resolve((inScript ? process.env.INIT_CWD : undefined) ?? process.cwd(), path);
}

/** Resolve a name inside a directory; throws unless the result stays inside it. */
export function insideDir(dir: string, name: string): string {
  const root = resolve(dir);
  const full = resolve(root, name);
  const rel = relative(root, full);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel) || rel.includes(sep + '..' + sep)) {
    throw new Error(`path "${name}" escapes ${root}`);
  }
  return full;
}
