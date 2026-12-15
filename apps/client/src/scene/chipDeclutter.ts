/** One chip's screen rectangle for the declutter pass: bottom centre x/y, size, and its rival's distance from the player. */
export interface ClutterItem {
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  dist: number;
}

/** Whether two chips' rectangles overlap (x is the centre, y the bottom edge). */
function overlaps(a: ClutterItem, b: ClutterItem): boolean {
  const across = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
  const down = Math.abs(a.y - a.height / 2 - (b.y - b.height / 2)) < (a.height + b.height) / 2;
  return across && down;
}

// Scratch flags reused every frame, so the pass allocates nothing: which chips are kept, and which are decided.
const kept: boolean[] = [];
const done: boolean[] = [];

/** The undecided visible chip nearest the player (lower index on a tie), or -1 when every one is decided. */
function nearestUndecided(items: readonly ClutterItem[], count: number): number {
  let best = -1;
  for (let i = 0; i < count; i++) {
    const item = items[i];
    if (!item?.visible || done[i] === true) continue;
    if (best < 0 || item.dist < (items[best]?.dist ?? Infinity)) best = i;
  }
  return best;
}

/** True when a chip already kept covers this one. */
function covered(items: readonly ClutterItem[], i: number, count: number): boolean {
  const me = items[i];
  for (let j = 0; me && j < count; j++) {
    const other = items[j];
    if (kept[j] === true && other && overlaps(me, other)) return true;
  }
  return false;
}

/**
 * Hide the chip of the farther rival wherever two visible chips overlap. Chips are decided nearest
 * the player first, so a hidden chip never hides another. Only the first count items are read. Sets visible=false in place; allocates no arrays.
 */
export function declutterChips(items: readonly ClutterItem[], count: number): void {
  kept.length = done.length = count;
  kept.fill(false);
  done.fill(false);
  for (let i = nearestUndecided(items, count); i >= 0; i = nearestUndecided(items, count)) {
    const item = items[i];
    if (!item) break;
    done[i] = true;
    if (covered(items, i, count)) item.visible = false;
    else kept[i] = true;
  }
}
