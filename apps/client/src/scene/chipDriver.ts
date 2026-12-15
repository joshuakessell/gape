import { MAX_HOLES } from '@gape/shared';
import type { Camera } from 'three';
import { type Rival, rivals } from '../game/holes';
import { chipNode, chipSize, layerInsets, noteOnScreen } from '../ui/chipRegistry';
import { type ChipPlacement, type ChipViewport, projectChip } from './chipProjection';

/** The modifier class that fades a chip in (UI-SPEC: 100ms linear opacity). */
export const CHIP_SHOWN_CLASS = 'rival-chip--shown';

/** What the driver last wrote to one chip node, so an unchanged frame writes nothing. */
interface Written {
  node: HTMLElement | null;
  x: number;
  y: number;
  shown: boolean;
}

const written: Written[] = Array.from({ length: MAX_HOLES }, () => ({ node: null, x: NaN, y: NaN, shown: false }));
const viewport: ChipViewport = { width: 0, height: 0, safeTop: 0, safeRight: 0, safeBottom: 0, safeLeft: 0, chipWidth: 0, chipHeight: 0 };

/** The record for a chip; a different node (a new round) starts clean, so a fresh node is never assumed shown. */
function recordFor(id: string, node: HTMLElement): Written | undefined {
  const w = written[Number(id)];
  if (!w) return undefined;
  if (w.node !== node) Object.assign(w, { node, x: NaN, y: NaN, shown: false });
  return w;
}

function setShown(w: Written, node: HTMLElement, shown: boolean): void {
  if (w.shown === shown) return;
  w.shown = shown;
  if (shown) node.classList.add(CHIP_SHOWN_CLASS);
  else node.classList.remove(CHIP_SHOWN_CLASS);
}

function setPosition(w: Written, node: HTMLElement, at: ChipPlacement): void {
  const rx = Math.round(at.x);
  const ry = Math.round(at.y);
  if (w.x === rx && w.y === ry) return;
  w.x = rx;
  w.y = ry;
  node.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
}

function fillViewport(size: { width: number; height: number }): void {
  viewport.width = size.width;
  viewport.height = size.height;
  viewport.safeTop = layerInsets.top;
  viewport.safeRight = layerInsets.right;
  viewport.safeBottom = layerInsets.bottom;
  viewport.safeLeft = layerInsets.left;
}

/** Place or hide one rival's chip; returns whether its rim was at least partly on screen. */
function driveOne(camera: Camera, rival: Rival, node: HTMLElement): boolean {
  const w = recordFor(rival.id, node);
  if (!w) return false;
  const chip = chipSize(rival.id);
  viewport.chipWidth = chip.width;
  viewport.chipHeight = chip.height;
  const placement = rival.alive ? projectChip(camera, rival, viewport) : undefined;
  if (placement?.visible) setPosition(w, node, placement);
  setShown(w, node, placement?.visible === true);
  return placement?.visible === true;
}

/**
 * Place every rival's name chip for this frame. Run after the camera has moved. A chip is written only
 * when its rounded position or visibility changed; a swallowed rival's chip is hidden (it fades out) and
 * the per-rival on-screen flags are refreshed for the toast rule.
 */
export function driveChips(camera: Camera, size: { width: number; height: number }): void {
  fillViewport(size);
  for (const rival of rivals) {
    const node = chipNode(rival.id);
    if (node) noteOnScreen(rival.id, driveOne(camera, rival, node));
  }
}
