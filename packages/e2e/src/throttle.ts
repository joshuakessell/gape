import type { BrowserContext, CDPSession, Page } from '@playwright/test';

/** DevTools "Fast 4G" as measured in RESEARCH: 165 ms round trip latency, 9 Mbit/s with a 0.9 safety factor, 4x CPU. */
export const FAST_4G = {
  latencyMs: 165,
  bytesPerSecond: (9e6 / 8) * 0.9,
  cpuRate: 4,
} as const;

/** A 390x844 phone at 3x with touch, for the throttled load. */
export const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
} as const;

/** Chromium flags that give headless a WebGL context through SwiftShader. */
export const SWIFTSHADER_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

/** Throttle the page's network and CPU over CDP; returns the session so a caller can lift it later. */
export async function applyFast4G(context: BrowserContext, page: Page): Promise<CDPSession> {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: FAST_4G.latencyMs,
    downloadThroughput: FAST_4G.bytesPerSecond,
    uploadThroughput: FAST_4G.bytesPerSecond,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: FAST_4G.cpuRate });
  return cdp;
}
