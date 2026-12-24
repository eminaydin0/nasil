// Service Worker for PWA

const CACHE_NAME = 'kuraline-v6';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/logo.png',
  '/favicon.ico',
  '/favicon-96.png',
  '/icon-192.png',
  '/icon-512.png',
];

function shouldBypassCache(url) {
  // Never cache Vite / React runtime (dev or hashed deps) — stale copies break hooks
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
  if (url.pathname.startsWith('/src/') || url.pathname.startsWith('/@') || url.pathname.includes('/node_modules/')) {
    return true;
  }
  if (url.pathname.startsWith('/assets/') && url.pathname.endsWith('.js')) return true;
  // Media: network-first — eski bozuk/HTML cache yüzünden araç fotoğrafları kaybolmasın
  if (url.pathname.startsWith('/media/')) return true;
  return false;
}

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch event - network first for HTML/navigation, cache for static assets
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept Vite/React modules — stale SW cache breaks React hooks
  if (shouldBypassCache(url)) {
    return;
  }

  const isNavigation = event.request.mode === 'navigate'
    || event.request.headers.get('accept')?.includes('text/html');

  // SPA routes & admin: always network first (avoid stale 404 shell)
  if (isNavigation || url.pathname.startsWith('/admin')) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) return response;

      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }

        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });

        return networkResponse;
      });
    })
  );
});

// Push notification event
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'Yeni bir oyun eklendi!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'kuraline-notification',
    actions: [
      {
        action: 'explore',
        title: 'Oyunu Gör',
        icon: '/icon-192.png'
      },
      {
        action: 'close',
        title: 'Kapat',
        icon: '/icon-192.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('Kuralı Ne?', options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'explore') {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

// Background sync event
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-comments') {
    event.waitUntil(syncComments());
  }
});

// Sync comments when back online
async function syncComments() {
  // Get pending comments from IndexedDB
  // Send them to server
}

// Periodic sync event (for updating content)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'update-games') {
    event.waitUntil(updateGames());
  }
});

async function updateGames() {
  // Fetch latest games from server
  // Update cache
}
