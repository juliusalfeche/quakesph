'use strict';

// Change this number whenever you publish an update, so installed copies refresh.
const CACHE_NAME = 'quakesph-v1.2.0';

// Relative paths, so it works under /quakesph/ on GitHub Pages and anywhere else.
const APP_FILES = [
    './',
    './index.html',
    './manifest.json',
    './assets/css/style.css',
    './assets/js/main.js',
    './assets/js/config.js',
    './assets/js/utils.js',
    './assets/js/quakes.js',
    './assets/js/api.js',
    './assets/js/map.js',
    './assets/js/ui.js',
    './assets/js/alerts.js',
    './assets/js/push.js',
    './assets/data/plates-ph.json',
    './assets/icons/icon.svg',
    './assets/icons/logo-mark.svg',
    './assets/icons/icon-192.png',
    './assets/icons/icon-512.png',
    './assets/icons/icon-maskable-512.png',
    './assets/icons/apple-touch-icon.png',
    './assets/icons/favicon-32.png',
    './assets/icons/badge-96.png'
];

// The map library is pinned to one exact version, so it is safe to keep a copy.
// The page still checks it against its integrity hash every time it is used.
const LEAFLET = [
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css',
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(APP_FILES);
        await Promise.allSettled(LEAFLET.map((url) => cache.add(url)));   // nice to have, not required
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names.filter((name) => name !== CACHE_NAME && name !== 'quakesph-location' && name !== 'quakesph-debug').map((name) => caches.delete(name)));
        await self.clients.claim();
    })());
});

// Alerts sent by the server, shown even when the app is closed.
self.addEventListener('push', (event) => {
    event.waitUntil((async () => {
        try {   // lets the ?test page show when a push last arrived
            await (await caches.open('quakesph-debug')).put('./last-push', new Response(String(Date.now())));
        } catch { /* debugging only */ }
        let q;
        try { q = event.data?.json().data; } catch { /* not JSON */ }
        if (!q) {   // a push must always show something
            await self.registration.showNotification('New earthquake alert', { body: 'Open QuakesPH for details.', icon: 'assets/icons/icon-192.png' });
            return;
        }
        let body = q.place;
        const saved = await caches.match('./location');
        if (saved) {
            const user = await saved.json();
            const rad = (d) => (d * Math.PI) / 180;
            const a = Math.sin(rad(q.lat - user.lat) / 2) ** 2 +
                Math.cos(rad(user.lat)) * Math.cos(rad(q.lat)) * Math.sin(rad(q.lon - user.lon) / 2) ** 2;
            body += ` (${Math.round(12742 * Math.asin(Math.sqrt(a))).toLocaleString('en-US')} km from you)`;
        }
        await self.registration.showNotification(`${q.test ? 'TEST: ' : ''}M${q.mag} earthquake`, {
            body, tag: q.id, icon: 'assets/icons/icon-192.png', badge: 'assets/icons/badge-96.png', vibrate: [200, 100, 200]
        });
    })());
});

// Tapping an alert brings the app forward.
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window' });
        const open = windows.find((w) => w.url.startsWith(self.registration.scope));
        await (open ? open.focus() : self.clients.openWindow('./'));
    })());
});

// Give up on a slow network after 4 s and use the saved copy instead.
const timeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), ms))]);

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);

    // Pinned map library: use the saved copy first.
    if (LEAFLET.includes(request.url)) {
        event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
        return;
    }

    // Our own files: newest version when online, saved copy when offline.
    // Everything else (earthquake data, map tiles) goes straight to the network.
    if (url.origin !== self.location.origin) return;

    const network = fetch(request);
    event.respondWith(
        timeout(network, 4000)
            .then((response) => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return response;
            })
            .catch(() =>
                caches.match(request).then((cached) =>
                    cached || (request.mode === 'navigate' ? caches.match('./index.html') : network.catch(() => Response.error()))
                )
            )
    );
});
