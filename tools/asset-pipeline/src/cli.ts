import { parseArgs } from 'node:util';
import { DEFAULT_INDEX, DEFAULT_LIST, DEFAULT_MODELS_DIR, resolveCliPath } from './paths.js';
import { runConvert, type RunResult } from './run.js';

const OPTIONS = {
  src: { type: 'string' },
  only: { type: 'string' },
  force: { type: 'boolean' },
  list: { type: 'string' },
  'models-dir': { type: 'string' },
  index: { type: 'string' },
} as const;

function totalLine(r: RunResult): string {
  const kb = Math.round(r.totalBytes / 1024);
  return `${r.converted} converted, ${r.skipped} skipped, ${r.pruned} pruned, ${kb} KB in ${r.models.length} models`;
}

async function convert(args: string[]): Promise<void> {
  const { values } = parseArgs({ args, options: OPTIONS });
  if (!values.src) throw new Error('convert needs --src <directory of raw .glb files>');
  const result = await runConvert({
    listFile: values.list ? resolveCliPath(values.list) : DEFAULT_LIST,
    srcDir: resolveCliPath(values.src),
    modelsDir: values['models-dir'] ? resolveCliPath(values['models-dir']) : DEFAULT_MODELS_DIR,
    indexFile: values.index ? resolveCliPath(values.index) : DEFAULT_INDEX,
    only: values.only ? values.only.split(',').filter(Boolean) : [],
    force: values.force ?? false,
  });
  for (const line of result.lines) console.log(line);
  console.log(totalLine(result));
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2).filter((a) => a !== '--');
  if (command !== 'convert') throw new Error(`unknown command "${command ?? ''}"; available: convert`);
  await convert(rest);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
