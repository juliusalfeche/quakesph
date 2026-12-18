// New-quake notifications. Works while the app is open (also in a background tab).
import { haversineKm } from './utils.js';

export function alertText(q, user) {
    if (!user) return q.place;
    const km = Math.round(haversineKm(user.lat, user.lon, q.lat, q.lon));
    return `${q.place} (${km.toLocaleString('en-US')} km from you)`;
}

// Quakes not seen before. Matches by time and distance too, so an EMSC quake
// that later appears from USGS under a new id is not announced twice.
export function findNew(quakes, seen, now = Date.now()) {
    return quakes.filter((q) => now - q.time <= 3_600_000 && !seen.some((s) =>
        s.id === q.id || (Math.abs(s.time - q.time) <= 90_000 && haversineKm(s.lat, s.lon, q.lat, q.lon) <= 60)));
}

export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;

export async function showAlert(q, user, { test = false } = {}) {
    if (!supported() || Notification.permission !== 'granted') throw new Error('notifications are not allowed');
    // Android only allows this route. Give up after 5 s if the service worker never starts.
    const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(() => reject(new Error('the service worker is not running')), 5000))
    ]);
    await registration.showNotification(`${test ? 'TEST: ' : ''}M${q.mag.toFixed(1)} earthquake`, {
        body: alertText(q, user), tag: q.id,
        icon: 'assets/icons/icon-192.png', badge: 'assets/icons/badge-96.png', vibrate: [200, 100, 200]
    });
}
