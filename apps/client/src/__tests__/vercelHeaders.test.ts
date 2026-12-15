// MOB-04 / 05-09 task 3: hashed assets are immutable-cached, the HTML shell is
// never cached, so a deploy is picked up while models and bundles stay warm.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}
const config = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'vercel.json'), 'utf8'),
) as { headers: HeaderRule[] };

function cacheControl(source: string): string | undefined {
  return config.headers
    .find((r) => r.source === source)
    ?.headers.find((h) => h.key.toLowerCase() === 'cache-control')?.value;
}

describe('vercel cache headers', () => {
  it('serves hashed models and bundles as immutable for a year', () => {
    for (const src of ['/models/(.*)', '/assets/(.*)']) {
      const v = cacheControl(src) ?? '';
      expect(v).toContain('immutable');
      expect(v).toContain('max-age=31536000');
    }
  });

  it('never caches the HTML shell', () => {
    for (const src of ['/', '/index.html']) {
      const v = cacheControl(src) ?? '';
      expect(v).toContain('no-cache');
      expect(v).not.toContain('immutable');
    }
  });
});
