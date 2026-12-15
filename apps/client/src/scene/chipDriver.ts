import { MAX_HOLES } from '@gape/shared';
import type { Camera } from 'three';
import { type Rival, rivals } from '../game/holes';
import { holeState } from '../holeState';
import { chipNode, chipSize, layerInsets, noteOnScreen } from '../ui/chipRegistry';
import { type ClutterItem, declutterChips } from './chipDeclutter';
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

/** One rival's chip for this frame: its node, where it would go, and whether its rim is on screen. */
interface Plan extends ClutterItem {
  node: HTMLElement | null;
  rimOnScreen: boolean;
}

const plans: Plan[] = Array.from({ length: MAX_HOLES }, () => ({
  node: null, rimOnScreen: false, visible: false, x: 0, y: 0, width: 0, height: 0, dist: 0,
}));

/** Work out one rival's chip placement into its plan. */
function planOne(camera: Camera, rival: Rival, plan: Plan): void {
  const chip = chipSize(rival.id);
  viewport.chipWidth = chip.width;
  viewport.chipHeight = chip.height;
  const placement = rival.alive ? projectChip(camera, rival, viewport) : undefined;
  plan.rimOnScreen = placement?.visible === true;
  plan.visible = plan.rimOnScreen;
  plan.x = placement?.x ?? 0;
  plan.y = placement?.y ?? 0;
  plan.width = chip.width;
  plan.height = chip.height;
  plan.dist = Math.hypot(rival.pos.x - holeState.pos.x, rival.pos.z - holeState.pos.z);
}

/** Write one planned chip to its node: position when shown, then the shown class. */
function writeOne(rival: Rival, plan: Plan): void {
  const node = plan.node;
  const w = node ? recordFor(rival.id, node) : undefined;
  if (!node || !w) return;
  if (plan.visible) setPosition(w, node, plan);
  setShown(w, node, plan.visible);
}

/**
 * Place every rival's name chip for this frame. Run after the camera has moved. A rival whose rim is
 * under MIN_RIM_ON_SCREEN on screen, or that is swallowed, has no chip; where two chips overlap the
 * one of the rival farther from the player is hidden. A chip is written only when its rounded position
 * or visibility changed. The per-rival on-screen flags (the toast rule) follow the rim, not the declutter.
 */
export function driveChips(camera: Camera, size: { width: number; height: number }): void {
  fillViewport(size);
  rivals.forEach((rival, i) => {
    const plan = plans[i];
    if (!plan) return;
    plan.node = chipNode(rival.id);
    if (plan.node) planOne(camera, rival, plan);
    else plan.visible = false;
  });
  declutterChips(plans, rivals.length);
  rivals.forEach((rival, i) => {
    const plan = plans[i];
    if (!plan?.node) return;
    writeOne(rival, plan);
    noteOnScreen(rival.id, plan.rimOnScreen);
  });
}
