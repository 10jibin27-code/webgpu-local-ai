/**
 * 로컬비서 서비스 워커.
 * 앱 껍데기(index·해시된 JS/CSS·폰트·OG)를 캐시해, 한 번 방문한 뒤에는
 * 인터넷이 끊겨도 페이지가 열리고 로컬 모델 추론을 이어갈 수 있게 한다.
 * 대화 내용은 여기 저장하지 않는다(대화는 localStorage).
 */
const VERSION = 'localbiseo-v1'
const PRECACHE = ['/', '/index.html', '/favicon.svg', '/og-cover.png',
  '/fonts/Pretendard-Regular.woff2', '/fonts/Pretendard-Bold.woff2', '/fonts/Pretendard-Black.woff2']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION)
      try {
        const response = await fetch('/index.html', { cache: 'reload' })
        const html = await response.clone().text()
        await cache.put('/index.html', response)
        const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
        await cache.addAll([...PRECACHE, ...assets])
      } catch {
        await cache.addAll(PRECACHE)
      }
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys.filter((key) => key.startsWith('localbiseo-') && key !== VERSION).map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // 해시된 정적 자산·폰트·ONNX 런타임은 캐시 우선
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/fonts/') ||
    url.pathname.startsWith('/ort/')
  ) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone()
              caches.open(VERSION).then((cache) => cache.put(request, copy))
            }
            return response
          }),
      ),
    )
    return
  }

  // 페이지 이동은 네트워크 우선, 실패하면 캐시된 index
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(VERSION).then((cache) => cache.put('/index.html', copy))
          }
          return response
        })
        .catch(async () => (await caches.match('/index.html')) || (await caches.match('/'))),
    )
  }
})
