// İnternetsiz açılması için. Önce internetten dener, yoksa kayıtlı kopyayı verir.
const SURUM = 'harcama-v2'
const DOSYALAR = ['./', 'index.html', 'stil.css', 'app.js', 'manifest.webmanifest',
  'pwa-192x192.png', 'pwa-512x512.png', 'apple-touch-icon.png']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)))
  self.skipWaiting()
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM).map(x => caches.delete(x)))))
  self.clients.claim()
})
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return
  e.respondWith(
    fetch(e.request)
      .then(r => { const kopya = r.clone(); caches.open(SURUM).then(c => c.put(e.request, kopya)); return r })
      .catch(() => caches.match(e.request))
  )
})
