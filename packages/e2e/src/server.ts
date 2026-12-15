import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { AddressInfo } from 'node:net';

// A tiny static server that behaves like the production host for the throttled run: gzip on the wire, the same
// Cache-Control rules as apps/client/vercel.json, files served only from inside the root.

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
const IMMUTABLE = 'public, max-age=31536000, immutable';

interface Served {
  readonly body: Buffer;
  readonly type: string;
  readonly gzipped: boolean;
}

// What a CDN compresses: text and wasm. Model and image files are already compressed, so they go out as they are.
const COMPRESSIBLE = /^(text\/|application\/(json|wasm)|image\/svg)/;

export interface StaticServer {
  readonly url: string;
  close(): Promise<void>;
}

/** The absolute file for a request path, or null when it would leave the root. */
export function resolveInside(root: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const file = resolve(root, `.${decoded.endsWith('/') ? `${decoded}index.html` : decoded}`);
  return file === root || file.startsWith(root + sep) ? file : null;
}

function cacheControl(urlPath: string): string {
  return urlPath.startsWith('/models/') || urlPath.startsWith('/assets/') ? IMMUTABLE : 'no-cache';
}

async function load(file: string, cache: Map<string, Served>): Promise<Served | null> {
  const hit = cache.get(file);
  if (hit) return hit;
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return null;
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const raw = await readFile(file);
  const gzipped = COMPRESSIBLE.test(type);
  const served = { body: gzipped ? gzipSync(raw) : raw, type, gzipped };
  cache.set(file, served);
  return served;
}

function send(res: ServerResponse, status: number, headers: Record<string, string | number>, body: Buffer | string): void {
  res.writeHead(status, headers);
  res.end(body);
}

function handler(root: string) {
  const cache = new Map<string, Served>();
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const urlPath = (req.url ?? '/').split('?')[0] ?? '/';
    const file = resolveInside(root, urlPath);
    const served = file ? await load(file, cache) : null;
    if (!served) return send(res, 404, { 'content-type': 'text/plain' }, 'not found');
    const headers: Record<string, string | number> = {
      'content-type': served.type,
      'cache-control': cacheControl(urlPath),
      'content-length': served.body.length,
    };
    if (served.gzipped) headers['content-encoding'] = 'gzip';
    send(res, 200, headers, served.body);
  };
}

/** Serve a directory on 127.0.0.1 at an ephemeral port. */
export async function startStaticServer(root: string): Promise<StaticServer> {
  const base = resolve(root);
  const handle = handler(base);
  const server: Server = createServer((req, res) => {
    void handle(req, res).catch(() => send(res, 500, { 'content-type': 'text/plain' }, 'server error'));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/`, close: () => new Promise((done) => {
    server.close(() => done());
    server.closeAllConnections();
  }) };
}
