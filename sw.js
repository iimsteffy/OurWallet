const CACHE = 'ourwallet-v1';
const BASE = '/OurWallet';
const ASSETS = [BASE + '/', BASE + '/index.html', BASE + '/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // share-target POST 처리
  if (e.request.url.includes('/share-target') && e.request.method === 'POST') {
    e.respondWith(
      (async () => {
        const fd = await e.request.formData();
        const file = fd.get('file');
        const clients = await self.clients.matchAll({ type: 'window' });
        if (clients.length > 0) {
          const buf = await file.arrayBuffer();
          clients[0].postMessage({
            type: 'SHARED_FILE',
            fileName: file.name,
            buffer: buf
          }, [buf]);
        }
        return Response.redirect(BASE + '/', 303);
      })()
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        if (!resp || resp.status !== 200 || resp.type !== 'basic') return resp;
        const clone = resp.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return resp;
      }).catch(() => caches.match(BASE + '/index.html'));
    })
  );
});
