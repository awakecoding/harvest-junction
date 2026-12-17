import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const base = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
  '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8',
  '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8'
};
const site = new Map();
for (const file of await readdir(base, { withFileTypes: true, recursive: true })) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  const body = await readFile(path), type = types[extname(path)];
  if (!type) continue;
  site.set('/' + path.slice(base.length).split(sep).join('/'), {
    body, type, gzip: body.length > 1024 && !/^(font|image)/.test(type) ? gzipSync(body) : null
  });
}
if (!site.has('/index.html')) throw new Error('Run npm run build before starting Harvest Junction.');
const port = Number(process.env.PORT ?? 4391);
const lan = process.argv.includes('--lan');
const server = createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = site.get(url === '/' ? '/index.html' : url);
  if (!file || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404); res.end('Not found'); return;
  }
  const zipped = file.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  const body = zipped ? file.gzip : file.body;
  res.writeHead(200, {
    'Content-Type': file.type, 'Content-Length': body.length, 'Vary': 'Accept-Encoding',
    'Cache-Control': url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff', ...(zipped ? { 'Content-Encoding': 'gzip' } : {})
  });
  res.end(req.method === 'HEAD' ? undefined : body);
});
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Harvest Junction: http://127.0.0.1:${port}/`);
  if (lan) for (const addr of Object.values(networkInterfaces()).flat()) {
    if (!addr.internal && addr.family === 'IPv4') console.log(`On your Wi-Fi: http://${addr.address}:${port}/`);
  }
  console.log('Keep this window open while playing. Press Ctrl+C to stop.');
});
