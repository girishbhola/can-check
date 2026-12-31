// Keeps the big, unchanging files on the phone, so the app opens fast on a weak signal. Everything else is fetched fresh first.
const V = 'can-check-15', FIXED = /\/(vendor|fonts|models)\//
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  // "no-cache" asks the site whether each file changed. GitHub Pages lets browsers reuse files for ten minutes, which could mix an old file with a new one after an update.
  const net = () => fetch(e.request, { cache: 'no-cache' }).then(o => { let r = o; if (o.ok && !FIXED.test(e.request.url)) { const h = new Headers(o.headers); h.set('Cache-Control', 'no-cache'); r = new Response(o.body, { status: o.status, statusText: o.statusText, headers: h }) } if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))) } return r })
  e.respondWith(FIXED.test(e.request.url) ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())))
})
