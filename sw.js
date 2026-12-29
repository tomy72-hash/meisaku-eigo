// Offline support for "名作で英語".
// - App shell + data: cached on install, served cache-first and refreshed in the background.
// - Audio: saved only by the page's per-level save buttons (never just by playing), and then
//   served from the cache with Range support (iOS Safari requests audio in byte ranges).
const VERSION = 'v38';
const SHELL = `eigo-shell-${VERSION}`;
const AUDIO = 'eigo-audio-v5';   // kept across app updates so saved audio is not lost; bump only when the audio itself changes (v5: constant bitrate, exact jumps to a sentence)
const SHELL_FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'works/index.json',
  'works/bocchan/data.json', 'works/bocchan/timings.json',
  'works/bocchan-1-2/data.json', 'works/bocchan-1-2/timings.json',
  'works/bocchan-1-3/data.json', 'works/bocchan-1-3/timings.json',
  'works/bocchan-1-4/data.json', 'works/bocchan-1-4/timings.json',
  'works/bocchan-1-5/data.json', 'works/bocchan-1-5/timings.json',
  'works/akahige-1-1/data.json', 'works/akahige-1-1/timings.json',
  'works/akahige-1-2/data.json', 'works/akahige-1-2/timings.json',
  'works/akahige-1-3/data.json', 'works/akahige-1-3/timings.json',
  'works/akahige-1-4/data.json', 'works/akahige-1-4/timings.json',
  'works/akahige-1-5/data.json', 'works/akahige-1-5/timings.json',
  'works/akahige-1-6/data.json', 'works/akahige-1-6/timings.json',
  'works/akahige-1-7/data.json', 'works/akahige-1-7/timings.json',
  'works/akahige-1-8/data.json', 'works/akahige-1-8/timings.json',
  'works/akahige-2-1/data.json', 'works/akahige-2-1/timings.json',
  'works/akahige-2-2/data.json', 'works/akahige-2-2/timings.json',
  'works/akahige-2-3/data.json', 'works/akahige-2-3/timings.json',
  'works/akahige-2-4/data.json', 'works/akahige-2-4/timings.json',
  'works/akahige-2-5/data.json', 'works/akahige-2-5/timings.json',
  'works/akahige-2-6/data.json', 'works/akahige-2-6/timings.json',
  'works/akahige-2-7/data.json', 'works/akahige-2-7/timings.json',
  'works/akahige-2-8/data.json', 'works/akahige-2-8/timings.json',
  'works/akahige-3-1/data.json', 'works/akahige-3-1/timings.json',
  'works/akahige-3-2/data.json', 'works/akahige-3-2/timings.json',
  'works/akahige-3-3/data.json', 'works/akahige-3-3/timings.json',
  'works/akahige-3-4/data.json', 'works/akahige-3-4/timings.json',
  'works/akahige-3-5/data.json', 'works/akahige-3-5/timings.json',
  'works/akahige-3-6/data.json', 'works/akahige-3-6/timings.json',
  'works/akahige-3-7/data.json', 'works/akahige-3-7/timings.json',
  'works/akahige-3-8/data.json', 'works/akahige-3-8/timings.json',
  'works/akahige-3-9/data.json', 'works/akahige-3-9/timings.json',
  'works/akahige-3-10/data.json', 'works/akahige-3-10/timings.json',
  'works/kumo-no-ito/data.json', 'works/kumo-no-ito/timings.json',
];

self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's HTTP cache so a new version really gets the new files.
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if ((k.startsWith('eigo-shell-') && k !== SHELL) || (k.startsWith('eigo-audio-') && k !== AUDIO)) await caches.delete(k);
    // Open pages see 'controllerchange' and reload themselves when it will not cut off the audio.
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.url.endsWith('.mp3')) e.respondWith(audio(req));
  else if (new URL(req.url).pathname.endsWith('/quiz.json')) e.respondWith(fresh(req));   // review questions are added often: network first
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

async function fresh(req) {
  const cache = await caches.open(SHELL);
  try { const r = await fetch(req.url, { cache: 'no-cache' }); if (r.ok) cache.put(req.url, r.clone()); return r; }
  catch { return (await cache.match(req.url)) || new Response('{}', { status: 404, headers: { 'Content-Type': 'application/json' } }); }
}

async function audio(req) {
  const cache = await caches.open(AUDIO);
  const res = await cache.match(req.url);
  if (!res) return fetch(req).catch(() => new Response('', { status: 504 }));   // not saved: stream it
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
