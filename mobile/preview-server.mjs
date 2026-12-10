// Local Wi-Fi preview only. Never included in the mobile web/native build.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const versionPath = '/__rentulo_preview_version';
const clientPath = '/__rentulo_preview_client.js';
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.pdf': 'application/pdf', '.mp4': 'video/mp4', '.webm': 'video/webm'
};

// Reload only on the ordinary home screen. Do not interrupt searches, forms,
// authentication, payments or other pages. Unavailable server = keep the page.
export function previewClient(revision) {
  return `(() => {
    'use strict';
    const revision = ${JSON.stringify(revision)};
    if (location.search || location.hash) return;
    let checking = false, reloading = false;
    async function check() {
      if (checking || reloading || document.visibilityState !== 'visible') return;
      if (!['/', '/index.html'].includes(location.pathname) || location.search || location.hash) return;
      checking = true;
      try {
        const response = await fetch('${versionPath}', { cache: 'no-store', credentials: 'omit' });
        if (!response.ok) return;
        const next = await response.text();
        if (next && next !== revision && document.visibilityState === 'visible' && !location.search && !location.hash) {
          reloading = true;
          location.reload();
        }
      } catch (_) { /* Server stopped during build; try again on return. */ }
      finally { checking = false; }
    }
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    setInterval(check, 5000);
  })();`;
}

function within(root, path) {
  const rel = relative(root, path);
  return rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
}

export async function createPreviewServer({directory, revision = randomUUID()} = {}) {
  const root = await realpath(directory ?? fileURLToPath(new URL('./www/', import.meta.url)));
  // Refuse to expose a different environment or an incomplete mobile build.
  const config = await readFile(resolve(root, 'js/supabase-config.js'), 'utf8');
  if (!config.includes('const RENTULO_DEPLOY_TARGET = "test";') ||
      !config.includes('const SUPABASE_URL = "https://vspposovhdgvbeukoivh.supabase.co/";')) {
    throw new Error('Preview refused: build is not Rentulo TEST');
  }
  const home = await readFile(resolve(root, 'index.html'), 'utf8');
  if (!home.includes('data-rentulo-mobile-page="index.html"') || !/<\/body>/i.test(home)) {
    throw new Error('Preview refused: mobile build is missing');
  }
  return createServer(async (req, res) => {
    const send = (status, type, content, extra = {}) => {
      const body = Buffer.isBuffer(content) ? content : Buffer.from(content);
      res.writeHead(status, {
        'Content-Type': type, 'Content-Length': body.length,
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'Pragma': 'no-cache', 'Expires': '0',
        'X-Content-Type-Options': 'nosniff', ...extra
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const plain = 'text/plain; charset=utf-8';
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, plain, 'Method not allowed', {Allow: 'GET, HEAD'});
    let pathname;
    try {
      const raw = req.url.split('?')[0];
      pathname = decodeURIComponent(raw);
      if (!pathname.startsWith('/') || pathname.startsWith('//') || /[\\\x00-\x1f\x7f:]/.test(pathname) ||
          pathname.split('/').some(part => part.startsWith('.'))) return send(400, plain, 'Invalid path');
    } catch { return send(400, plain, 'Invalid path'); }
    if (pathname === versionPath) return send(200, plain, revision);
    if (pathname === clientPath) return send(200, mime['.js'], previewClient(revision));
    const localPath = pathname === '/' ? '/index.html' : pathname;
    try {
      const path = await realpath(resolve(root, '.' + localPath));
      if (!within(root, path) || !(await stat(path)).isFile()) return send(404, plain, 'Not found');
      const type = mime[extname(path).toLowerCase()] ?? 'application/octet-stream';
      let body = await readFile(path);
      if (localPath === '/index.html') {
        body = body.toString('utf8').replace(/<\/body>/i, `<script src="${clientPath}?revision=${encodeURIComponent(revision)}"></script>\n</body>`);
      }
      return send(200, type, body);
    } catch (error) {
      if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error?.code)) return send(404, plain, 'Not found');
      console.error('Preview request failed:', error?.code ?? error?.name ?? 'Unknown error');
      return send(500, plain, 'Preview error');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = 8089; // One stable preview origin, separate from the old cached 8088.
  const server = await createPreviewServer();
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(port, '0.0.0.0', () => {
    console.log('Rentulo TEST - local preview (no cache, automatic home refresh)');
    console.log(`http://127.0.0.1:${port}/`);
    for (const entries of Object.values(networkInterfaces())) {
      for (const item of entries ?? []) if (item.family === 'IPv4' && !item.internal) console.log(`http://${item.address}:${port}/`);
    }
    console.log('Use trusted local Wi-Fi only. Stop with Ctrl+C. Restart after every build.');
  });
}
