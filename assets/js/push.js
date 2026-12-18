// Web Push through Firebase Cloud Messaging. Fill in PUSH with your Firebase and Worker settings.
export const PUSH = {
    workerUrl: 'https://quakesph-push.juliusalfeche.workers.dev',
    vapidKey: 'BEVo6kJI277UyBaZMpodfLcIZkrFoODzgeBsmoc5p3l3AqUxzyDEX8qKwY6xvDWk9Unw1n-4gQVD5xyJKMK958M',
    firebase: { apiKey: 'AIzaSyCsKK90HnfIMC2M1uxfvu8MI_4o3rkZSJY', projectId: 'quakesph-5a058', messagingSenderId: '685974021311', appId: '1:685974021311:web:14a45145d6419b67ec120a' }
};
export const pushReady = () => Boolean(PUSH.workerUrl && PUSH.vapidKey && PUSH.firebase.apiKey);

const SDK = 'https://www.gstatic.com/firebasejs/13.4.0';
const ID_KEY = 'quakesph:push-id';
const LOC_CACHE = 'quakesph-location';

async function call(method, body) {
    const response = await fetch(`${PUSH.workerUrl}/subscribe`, { method, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
}

export async function enablePush() {
    const [{ initializeApp }, fcm] = await Promise.all([import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-messaging.js`)]);
    const messaging = fcm.getMessaging(initializeApp(PUSH.firebase));
    const registration = await navigator.serviceWorker.ready;
    const id = await new Promise((resolve, reject) => {
        setTimeout(() => reject(new Error('registration timed out')), 15_000);
        fcm.onRegistered(messaging, resolve);
        fcm.register(messaging, { vapidKey: PUSH.vapidKey, serviceWorkerRegistration: registration }).catch(reject);
    });
    const test = new URLSearchParams(location.search).has('test');
    const marker = `${id}|${test}`;
    if (localStorage.getItem(ID_KEY) !== marker) await call('POST', { id, test });   // only when new or changed
    localStorage.setItem(ID_KEY, marker);
}

export async function disablePush() {
    await saveLocation(null);
    const id = localStorage.getItem(ID_KEY)?.split('|')[0];
    if (id) await call('DELETE', { id });
    localStorage.removeItem(ID_KEY);
}

// Kept on this device only, so the service worker can work out "km from you".
export async function saveLocation(user) {
    if (!('caches' in window)) return;
    const cache = await caches.open(LOC_CACHE);
    if (user) await cache.put('./location', new Response(JSON.stringify(user)));
    else await cache.delete('./location');
}
