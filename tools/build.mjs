// Copies the game into dist/, stamps an offline service worker and Cloudflare headers.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist');
await rm(out, { recursive: true, force: true }); await mkdir(out);
for (const f of ['style.css', 'manifest.webmanifest', 'src', 'vendor', 'icons', 'assets']) await cp(path.join(root, f), path.join(out, f), { recursive: true, filter: p => !path.basename(p).startsWith('.') });
await rm(path.join(out, 'assets/paint/title.webp'), { force: true }); await rm(path.join(out, 'assets/paint/title-wide.webp'), { force: true });
await writeFile(path.join(out, 'pwa.js'), 'window.ALLCLEAR_SW = true;\n');
const html = (await readFile(path.join(root, 'index.html'), 'utf8')).replace('<script type="module"', '<script src="pwa.js"></script>\n<script type="module"'); await writeFile(path.join(out, 'index.html'), html);
const map = html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1], hash = createHash('sha256').update(map).digest('base64');
const files = (await readdir(out, { recursive: true, withFileTypes: true })).filter(d => d.isFile() && !/LICENSE|share\.jpg/.test(d.name)).map(d => path.relative(out, path.join(d.parentPath, d.name)).split(path.sep).join('/')).sort();
const h = createHash('sha256'); for (const f of files) h.update(f).update(await readFile(path.join(out, f))); const v = h.digest('hex').slice(0, 12);
await writeFile(path.join(out, 'sw.js'), `const V = 'allclear-${v}', FILES = ${JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])};
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('allclear-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
`);
await writeFile(path.join(out, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-${hash}'; connect-src 'self' blob:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
/sw.js
  Cache-Control: no-cache
`);
let size = 0; for (const f of files) size += (await readFile(path.join(out, f))).length; console.log(`dist/ ready: ${files.length} files, ${(size / 1e6).toFixed(1)} MB, version ${v}`);
