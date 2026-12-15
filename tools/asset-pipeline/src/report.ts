import type { AssetList } from './assetList.js';
import { CLASS_BUDGETS, type ClassName } from './budgets.js';
import type { ModelEntry } from './outputs.js';

/** A simplify error above this means the model lost visible shape (RESEARCH Pitfall 8). */
export const SIMPLIFY_ERROR_WARN = 0.1;
/** Triangles more than this over target mean the budget was not reached. */
export const TRIS_OVER_WARN = 1.05;
/** Depth above this times width hints that the model lies along the wrong axis. */
export const YAW_HINT_RATIO = 1.15;

function targetOf(entry: ModelEntry, list: AssetList): number {
  const row = list.assets.find((r) => r.id === entry.id);
  return row?.tris ?? CLASS_BUDGETS[entry.class as ClassName]?.tris ?? entry.tris;
}

function notes(entry: ModelEntry, target: number): string[] {
  const [width, , depth] = entry.bbox;
  const out: string[] = [];
  if (depth > YAW_HINT_RATIO * width) out.push('yaw? deeper than wide, try yaw 90 or 270');
  if (entry.simplifyError > SIMPLIFY_ERROR_WARN) out.push(`warning: simplify error ${entry.simplifyError.toFixed(3)} is above ${SIMPLIFY_ERROR_WARN}`);
  if (entry.tris > target * TRIS_OVER_WARN) out.push(`warning: ${entry.tris} tris is over the ${target} target`);
  return out;
}

/** One line per model: tris and target, size, luma, gain, simplify error, w:d aspect, then hints and warnings. */
export function formatReport(entries: readonly ModelEntry[], list: AssetList): string[] {
  return entries.map((entry) => {
    const target = targetOf(entry, list);
    const [width, , depth] = entry.bbox;
    const cols = [
      entry.id.padEnd(26),
      `${entry.tris}/${target} tris`,
      `${(entry.bytes / 1024).toFixed(1)} KB`,
      `luma ${entry.luma.toFixed(2)}`,
      `gain ${entry.gain.toFixed(2)}`,
      `err ${entry.simplifyError.toFixed(3)}`,
      `w:d ${(width / depth).toFixed(2)}`,
    ];
    return [cols.join('  '), ...notes(entry, target)].join('  | ');
  });
}
