// 凪のタスク service worker
// 常に最新の画面を取りに行き、通信できないときだけ「最後に取れた最新版」を出す。
// 古い版の保存データは有効化のたびに全部消す。
const C = 'nagi-task-sw-2027-01-01';

self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k)));
    await self.clients.claim();
    // 古い画面を開いたままの窓があれば読み込み直す
    for (const c of await self.clients.matchAll({ type: 'window' })) { try { c.navigate(c.url); } catch (e) {} }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // 画面そのもの（アプリ起動・再読み込み）は、URLの違いに関係なく index.html として扱う
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(C);
      try {
        const r = await fetch(req, { cache: 'no-store' });
        if (r.ok) cache.put('index.html', r.clone());
        return r;
      } catch (err) {
        return (await cache.match('index.html')) || Response.error();
      }
    })());
    return;
  }

  // アイコンなど：通信優先、だめなら保存分
  e.respondWith((async () => {
    const cache = await caches.open(C);
    try {
      const r = await fetch(req);
      if (r.ok) cache.put(req, r.clone());
      return r;
    } catch (err) {
      return (await cache.match(req)) || Response.error();
    }
  })());
});
