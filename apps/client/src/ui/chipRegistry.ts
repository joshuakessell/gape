import { MAX_HOLES } from '@gape/shared';

// DOM nodes of the rival name chips by hole id, plus the layer's safe insets and which rivals were on
// screen last frame. Plain arrays and numbers: the frame loop reads them with no React in between.

/** The layer's padding in pixels (its safe-area insets), read on mount and on resize only. */
export const layerInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** One chip's measured size: the inner wrapper that carries the swatch and name. */
export interface ChipSize {
  width: number;
  height: number;
}

const nodes: (HTMLElement | null)[] = new Array<HTMLElement | null>(MAX_HOLES).fill(null);
const sizes: ChipSize[] = Array.from({ length: MAX_HOLES }, () => ({ width: 0, height: 0 }));
const seen: boolean[] = new Array<boolean>(MAX_HOLES).fill(false);

const idIndex = (id: string): number => Number(id);

function measure(index: number): void {
  // No instanceof here: node tests hand in minimal fake nodes.
  const inner = nodes[index]?.firstElementChild as HTMLElement | null | undefined;
  const size = sizes[index];
  if (!inner || !size) return;
  size.width = inner.offsetWidth;
  size.height = inner.offsetHeight;
}

/**
 * Remember (or with null forget) the chip node for a hole id and measure its size. Registering the
 * node already held is a no-op, so a re-render never clears the on-screen flag or forces a layout read.
 */
export function registerChip(id: string, el: HTMLElement | null): void {
  const index = idIndex(id);
  if (index < 0 || index >= MAX_HOLES || nodes[index] === el) return;
  nodes[index] = el;
  seen[index] = false;
  if (el) measure(index);
}

/** The chip node for a hole id, if it is mounted. */
export function chipNode(id: string): HTMLElement | null {
  return nodes[idIndex(id)] ?? null;
}

/** The measured size of a hole's chip; zero until it mounts. */
export function chipSize(id: string): ChipSize {
  return sizes[idIndex(id)] ?? { width: 0, height: 0 };
}

function readInsets(layer: HTMLElement): void {
  const style = getComputedStyle(layer);
  layerInsets.top = parseFloat(style.paddingTop) || 0;
  layerInsets.right = parseFloat(style.paddingRight) || 0;
  layerInsets.bottom = parseFloat(style.paddingBottom) || 0;
  layerInsets.left = parseFloat(style.paddingLeft) || 0;
}

/** Track the chip layer: read its safe insets now and whenever the window resizes (never per frame). Returns the cleanup. */
export function registerChipLayer(layer: HTMLElement | null): () => void {
  if (!layer) return () => undefined;
  const refresh = (): void => {
    readInsets(layer);
    for (let i = 0; i < MAX_HOLES; i++) measure(i);
  };
  refresh();
  window.addEventListener('resize', refresh);
  return () => window.removeEventListener('resize', refresh);
}

/** Record whether a rival's rim was at least partly on screen this frame. */
export function noteOnScreen(id: string, flag: boolean): void {
  const index = idIndex(id);
  if (index >= 0 && index < MAX_HOLES) seen[index] = flag;
}

/** Whether the rival's rim was at least partly on screen in the last driven frame. */
export function wasOnScreen(id: string): boolean {
  return seen[idIndex(id)] ?? false;
}

/** Forget every on-screen flag; a round reset calls it, since the chip nodes outlive a round. */
export function resetChipState(): void {
  seen.fill(false);
}
