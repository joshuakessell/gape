import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { readAssetList } from './assetList.js';
import { checkOutputs } from './check.js';
import { readIndex } from './outputs.js';
import { DEFAULT_INDEX, DEFAULT_LIST, DEFAULT_MODELS_DIR, REPO_ROOT, resolveCliPath } from './paths.js';
import { formatReport } from './report.js';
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

async function check(): Promise<void> {
  const list = await readAssetList(DEFAULT_LIST);
  const index = await readIndex(DEFAULT_INDEX);
  const problems = checkOutputs({ list, index, modelsDir: DEFAULT_MODELS_DIR });
  if (problems.length === 0) {
    console.log(`ok ${index.models.length} models`);
    return;
  }
  for (const problem of problems) console.error(problem);
  process.exitCode = 1;
}

// A fixed command and argument list, no shell, nothing user-supplied (T-05-10).
const CLIENT_REPORT = ['--filter', '@gape/client', 'exec', 'vitest', 'run', '--reporter=verbose', 'src/__tests__/modelReport.test.ts'];

/** Pipeline table first, then the client-side readability report; the report only warns, so it never fails the command. */
async function report(): Promise<void> {
  const list = await readAssetList(DEFAULT_LIST);
  const index = await readIndex(DEFAULT_INDEX);
  for (const line of formatReport(index.models, list)) console.log(line);
  console.log('\nReadability report (warnings only):');
  try {
    execFileSync('pnpm', CLIENT_REPORT, { cwd: REPO_ROOT, stdio: 'inherit', env: { ...process.env, MODEL_REPORT: '1' } });
  } catch {
    console.log(`The readability report did not run. Run it by hand: MODEL_REPORT=1 pnpm ${CLIENT_REPORT.join(' ')}`);
  }
}

const COMMANDS: Record<string, (args: string[]) => Promise<void>> = { convert, check, report };

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2).filter((a) => a !== '--');
  const run = Object.hasOwn(COMMANDS, command ?? '') ? COMMANDS[command ?? ''] : undefined;
  if (!run) throw new Error(`unknown command "${command ?? ''}"; available: ${Object.keys(COMMANDS).join(', ')}`);
  await run(rest);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
