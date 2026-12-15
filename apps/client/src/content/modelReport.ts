import { type ZoneKind, fillRatio, hullSize } from '@gape/shared';
import { ZONE_COLORS, contrastRatio } from '../scene/palette';
import { PROP_RULES } from './city';
import { MANIFEST } from './manifest';
import { MODELS, type ModelEntry } from './models';

// The readability report (UI-SPEC Readability report). It lives in the client because the hulls (manifest)
// and the zones (PROP_RULES, ZONE_COLORS) do; the pipeline's report command runs the test that prints it.
// Both numbers only ever produce warnings: a model that reads poorly is a taste call for the phone pass.

/** Below this fit fill the model sits loose in its hull box, so its silhouette and its collider disagree. */
export const FIT_FILL_WARN = 0.75;
/** Below this contrast against a zone it stands on, the model's mean colour blends into the ground. */
export const ZONE_CONTRAST_WARN = 1.3;

export interface ReportRow {
  archetype: string;
  model: string;
  fit: ModelEntry['fit'];
  fill: number;
  zones: readonly ZoneKind[];
  /** Lowest contrast between the model's mean colour and the zones its archetype is placed on; null with no zone. */
  contrast: number | null;
}

function zonesOf(archetype: string): ZoneKind[] {
  return [...new Set(PROP_RULES.filter((r) => r.defId === archetype).map((r) => r.zone))];
}

function lowestContrast(color: string, zones: readonly ZoneKind[]): number | null {
  const ratios = zones.map((zone) => contrastRatio(color, ZONE_COLORS[zone]));
  return ratios.length === 0 ? null : Math.min(...ratios);
}

function rowFor(entry: ModelEntry, archetype: string): ReportRow[] {
  const def = MANIFEST.props.find((p) => p.id === archetype);
  if (!def) return [];
  const [w, h, d] = entry.bbox;
  const zones = zonesOf(archetype);
  const fill = fillRatio({ w, h, d }, hullSize(def), entry.fit);
  return [{ archetype, model: entry.id, fit: entry.fit, fill, zones, contrast: lowestContrast(entry.color, zones) }];
}

/** One row per (archetype, model) pair, in index order. */
export function reportRows(): ReportRow[] {
  return MODELS.flatMap((entry) => [entry.archetype, ...entry.alsoFor].flatMap((a) => rowFor(entry, a)));
}

/** The warning lines for one row: a loose fit and a low contrast, nothing else. */
export function warningsFor(row: ReportRow): string[] {
  const out: string[] = [];
  const name = `${row.archetype}/${row.model}`;
  if (row.fill < FIT_FILL_WARN) out.push(`${name}: fit fill ${row.fill.toFixed(2)} is under ${FIT_FILL_WARN} (loose in its hull box)`);
  if (row.contrast !== null && row.contrast < ZONE_CONTRAST_WARN) {
    out.push(`${name}: zone contrast ${row.contrast.toFixed(2)} is under ${ZONE_CONTRAST_WARN} (blends into ${row.zones.join(', ')})`);
  }
  return out;
}
