import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..');
const LOADER = join('models', 'loader.ts');
const BOOT = join('game', 'modelBoot.ts');
const ADDONS = ['three/addons/loaders/GLTFLoader.js', 'three/addons/libs/meshopt_decoder.module.js'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const strip = (text: string): string => text.replace(/\/\/.*$/gm, '');
const rel = (files: string[]): string[] => files.map((f) => relative(SRC, f));

// Module specifiers a file brings in by static import or export-from, and by dynamic import().
function staticSpecifiers(text: string): string[] {
  const found = [...strip(text).matchAll(/(?:import|export)\s+(?!type\b)[^;'"]*?['"]([^'"]+)['"]/g)];
  return found.map((m) => m[1]!);
}
function dynamicSpecifiers(text: string): string[] {
  return [...strip(text).matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]!);
}

describe('model loader import guard', () => {
  const files = sourceFiles(SRC);
  const read = (f: string): string => readFileSync(f, 'utf8');

  it('finds the client source', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it('lets only the loader import the glTF loader and the meshopt decoder', () => {
    const users = files.filter((f) => [...staticSpecifiers(read(f)), ...dynamicSpecifiers(read(f))].some((s) => ADDONS.includes(s)));
    expect(rel(users)).toEqual([LOADER]);
  });

  it('never statically imports the loader module', () => {
    const users = files.filter((f) => staticSpecifiers(read(f)).some((s) => /(^|\/)models\/loader$|^\.\/loader$/.test(s)));
    expect(rel(users)).toEqual([]);
  });

  it('keeps the one dynamic import of the loader in modelBoot', () => {
    const users = files.filter((f) => dynamicSpecifiers(read(f)).some((s) => s.endsWith('models/loader')));
    expect(rel(users)).toEqual([BOOT]);
  });
});
