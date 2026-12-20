// Offline support for "名作で英語".
// - App shell + data: cached on install, served cache-first and refreshed in the background.
// - Audio: saved by the page's "オフライン用に保存" button (or as it is played),
//   served from the cache with Range support (iOS Safari requests audio in byte ranges).
const VERSION = 'v15';
const SHELL = `eigo-shell-${VERSION}`;
const AUDIO = 'eigo-audio-v4';   // kept across app updates so saved audio is not lost; bump only when the audio itself changes (v4: silence trimmed, timings match the voice)
const SHELL_FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'works/index.json', 'works/bocchan/data.json', 'works/kumo-no-ito/data.json',
  'works/bocchan/timings.json', 'works/kumo-no-ito/timings.json',
];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache so a new version really gets the new files.
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    let upgraded = false;
    for (const k of await caches.keys()) {
      if (k.startsWith('eigo-shell-') && k !== SHELL) upgraded = true;
      if ((k.startsWith('eigo-shell-') && k !== SHELL) || (k.startsWith('eigo-audio-') && k !== AUDIO)) await caches.delete(k);
    }
    await self.clients.claim();
    // An older version was open: reload those pages so they show this version right away.
    if (upgraded) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.url.endsWith('.mp3')) e.respondWith(audio(req));
  else e.respondWith(shell(req, e));
});

async function shell(req, e) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req, { ignoreSearch: true }) ||
    (req.mode === 'navigate' ? await cache.match('index.html') : undefined);
  // Fetch by URL: a navigation Request cannot be re-sent with extra options.
  const update = fetch(req.url, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => undefined);
  if (hit) { e.waitUntil(update); return hit; }
  return (await update) || new Response('オフラインです', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

async function audio(req) {
  const cache = await caches.open(AUDIO);
  let res = await cache.match(req.url);
  if (!res) {
    try {
      const full = await fetch(req.url);              // whole file, so it can be cached
      if (full.ok && full.status === 200) { await cache.put(req.url, full.clone()); res = full; }
      else return full;
    } catch {
      return new Response('', { status: 504 });
    }
  }
  const range = req.headers.get('range');
  if (!range) return res;
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = size - +m[2]; end = size - 1; }   // suffix range
  end = Math.min(end, size - 1);
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1),
    },
  });
}
