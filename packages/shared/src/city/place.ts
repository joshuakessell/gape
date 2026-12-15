import { SPAWN_CLEAR_RADIUS } from '../layout.js';
import { type PropDef, circumscribedRadius } from '../manifest.js';
import type { Vec2 } from '../vec2.js';
import { CITY_GAP, ZONE_MARGIN, footprintBox, insideRect, rectsOverlap, shrinkRect } from './boxes.js';
import { slotsFor } from './slots.js';
import type { CityContent, PropRule, Rect, SlotPattern, Zone, ZonedProp } from './types.js';

function failRule(index: number, why: string): never {
  throw new Error(`invalid prop rule ${index}: ${why}`);
}

const isAbove = (v: number | undefined, min: number): boolean => v !== undefined && Number.isFinite(v) && v > min;
const isAtLeast = (v: number | undefined, min: number): boolean => v !== undefined && Number.isFinite(v) && v >= min;

type LinePattern = Extract<SlotPattern, { kind: 'line' }>;

function checkLine(index: number, p: LinePattern): void {
  if (!isAtLeast(p.offset, 0)) failRule(index, 'offset must be a finite number of at least 0');
  if (p.start !== undefined && !isAtLeast(p.start, 0)) failRule(index, 'start must be a finite number of at least 0');
}

function checkPattern(index: number, p: SlotPattern): void {
  if (p.kind === 'fill') return;
  if (p.kind === 'scatter') {
    if (!isAtLeast(p.perArea, 0)) failRule(index, 'density must be a finite number of at least 0');
    return;
  }
  if (!isAbove(p.spacing, 0)) failRule(index, 'spacing must be a finite number above 0');
  if (p.kind === 'line') checkLine(index, p);
}

/** Throw a named error for the first invalid rule; returns the archetypes by id. Called at startup. */
export function validateRules(content: CityContent): Map<string, PropDef> {
  const defs = new Map(content.manifest.props.map((d) => [d.id, d]));
  content.rules.forEach((rule, i) => {
    if (!defs.has(rule.defId)) failRule(i, `unknown archetype ${rule.defId}`);
    const chance = rule.chance ?? 1;
    if (!(chance >= 0 && chance <= 1)) failRule(i, 'chance must be between 0 and 1');
    checkPattern(i, rule.pattern);
  });
  return defs;
}

/** What one rule needs while it runs over the zones; boxes are the accepted footprints per zone id. */
interface RuleRun {
  rule: PropRule;
  def: PropDef;
  rng: () => number;
  out: ZonedProp[];
  boxes: Map<number, Rect[]>;
}

interface Draw {
  keep: boolean;
  yaw: number;
}

function yawFor(mode: 'axis' | 'free', zone: Zone, u: number): number {
  if (mode === 'free') return u * Math.PI * 2;
  const base = zone.axis === 'x' ? 0 : Math.PI / 2;
  return u < 0.5 ? base + Math.PI : base;
}

/** Both draws happen for every candidate, so the stream does not depend on what the filters decide. */
function drawCandidate(rule: PropRule, zone: Zone, rng: () => number): Draw {
  const keep = rng() < (rule.chance ?? 1);
  return { keep, yaw: yawFor(rule.yaw ?? 'free', zone, rng()) };
}

interface ZoneCtx {
  inner: Rect;
  boxes: Rect[];
}

function fits(box: Rect, at: { pos: Vec2; def: PropDef }, zc: ZoneCtx): boolean {
  if (!insideRect(box, zc.inner)) return false;
  if (Math.hypot(at.pos.x, at.pos.z) < SPAWN_CLEAR_RADIUS + circumscribedRadius(at.def)) return false;
  return !zc.boxes.some((b) => rectsOverlap(box, b, CITY_GAP));
}

function placeInZone(run: RuleRun, zone: Zone): void {
  const boxes = run.boxes.get(zone.id) ?? [];
  run.boxes.set(zone.id, boxes);
  const zc = { inner: shrinkRect(zone.rect, ZONE_MARGIN), boxes };
  for (const pos of slotsFor(zone, run.rule.pattern, run.rng)) {
    const { keep, yaw } = drawCandidate(run.rule, zone, run.rng);
    const box = footprintBox(run.def, pos, yaw);
    if (!keep || !fits(box, { pos, def: run.def }, zc)) continue;
    boxes.push(box);
    run.out.push({ uid: run.out.length, defId: run.def.id, pos, rotationY: yaw, zoneId: zone.id });
  }
}

function zonesFor(zones: readonly Zone[], rule: PropRule): Zone[] {
  return zones.filter((z) => z.kind === rule.zone && (!z.intersection || rule.intersections === true));
}

/**
 * Place props by rule: for each rule in table order, each matching zone in id order, each candidate of
 * the pattern. Every kept prop lies inside its zone (shrunk by ZONE_MARGIN), clear of the start point
 * and CITY_GAP away from every earlier prop in the same zone. Throws for an invalid rule.
 */
export function placeRules(zones: readonly Zone[], content: CityContent, rng: () => number): ZonedProp[] {
  const defs = validateRules(content);
  const out: ZonedProp[] = [];
  const boxes = new Map<number, Rect[]>();
  for (const rule of content.rules) {
    const run = { rule, def: defs.get(rule.defId)!, rng, out, boxes };
    for (const zone of zonesFor(zones, rule)) placeInZone(run, zone);
  }
  return out;
}
