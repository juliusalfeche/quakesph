// Checks USGS every minute and pushes new M4+ quakes to subscribers.
import { buildUrls } from '../assets/js/api.js';
import { filterByPar, normalizeUsgs } from '../assets/js/quakes.js';
import { findNew } from '../assets/js/alerts.js';
import { ALERT_MIN_MAG } from '../assets/js/config.js';

const b64 = (data) => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (value) => b64(new TextEncoder().encode(JSON.stringify(value)));

let cached = null;   // reused while this Worker instance stays warm

async function accessToken(env) {
    if (cached && cached.expires > Date.now() + 60_000) return cached.auth;
    const account = JSON.parse(env.SERVICE_ACCOUNT);
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${text({ alg: 'RS256', typ: 'JWT' })}.${text({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
    const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('pkcs8', der, algorithm, false, ['sign']);
    const signature = await crypto.subtle.sign(algorithm.name, key, new TextEncoder().encode(unsigned));
    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64(signature)}` })
    });
    if (!response.ok) throw new Error(`auth ${response.status}`);
    const auth = { token: (await response.json()).access_token, project: account.project_id };
    cached = { auth, expires: Date.now() + 3_300_000 };
    return auth;
}

async function fcm(auth, path, method, body) {
    return fetch(`https://fcm.googleapis.com/v1/projects/${auth.project}/${path}`, {
        method, headers: { authorization: `Bearer ${auth.token}`, 'content-type': 'application/json' },
        body: body && JSON.stringify(body)
    });
}

const send = (auth, topic, q) => fcm(auth, 'messages:send', 'POST', { message: {
    topic,
    data: { id: q.id, mag: q.mag.toFixed(1), place: q.place, lat: String(q.lat), lon: String(q.lon), test: q.test ? '1' : '' },
    webpush: { headers: { TTL: '3600', Urgency: 'high' } }
} });

export default {
    async scheduled(event, env) {
        const response = await fetch(buildUrls('hour', ALERT_MIN_MAG).usgs);
        if (!response.ok) throw new Error(`USGS ${response.status}`);
        const quakes = filterByPar(normalizeUsgs(await response.json()));
        const seen = await env.STATE.get('seen', 'json');
        if (!seen) return env.STATE.put('seen', JSON.stringify(quakes));   // first run: stay quiet
        const fresh = findNew(quakes, seen).slice(0, 5);
        if (!fresh.length) return;
        const auth = await accessToken(env);
        for (const q of fresh) {
            const result = await send(auth, 'quakes-m4', q);
            if (result.ok) seen.push(q);
            else console.error('send failed', result.status, await result.text());
        }
        await env.STATE.put('seen', JSON.stringify(seen.slice(-200)));
    },

    async fetch(request, env) {
        try {
            return await this.handle(request, env);
        } catch (error) {
            console.error(error);
            const origin = request.headers.get('origin');
            const headers = env.ALLOWED_ORIGINS.split(',').includes(origin) ? { 'access-control-allow-origin': origin } : {};
            return new Response(null, { status: 500, headers });
        }
    },

    async handle(request, env) {
        const origin = request.headers.get('origin');
        const allowed = env.ALLOWED_ORIGINS.split(',').includes(origin);
        const headers = { 'access-control-allow-origin': allowed ? origin : 'null', 'access-control-allow-methods': 'POST, DELETE' };
        const reply = (status) => new Response(null, { status, headers });
        const fail = async (result) => {
            const detail = (await result.text()).slice(0, 600);
            console.error('Firebase refused:', result.status, detail);
            return reply(502);   // details stay in the logs, not in the response
        };
        if (request.method === 'OPTIONS') return reply(204);
        const { pathname } = new URL(request.url);

        // Dummy quake, only for devices that subscribed with ?test, only with your key.
        if (pathname === '/test' && request.method === 'POST') {
            if (!env.TEST_KEY || request.headers.get('authorization') !== env.TEST_KEY) return reply(401);
            const result = await send(await accessToken(env), 'quakes-test', {
                id: `TEST:${Date.now()}`, mag: 5.2, lat: 8.8, lon: 126.55, test: true, place: '27 km E of Marihatag, Philippines'
            });
            return result.ok ? reply(204) : fail(result);
        }

        if (pathname !== '/subscribe' || !allowed) return reply(404);
        const { id, test } = await request.json().catch(() => ({}));
        if (typeof id !== 'string' || !/^[\w:.-]{10,300}$/.test(id)) return reply(400);
        const auth = await accessToken(env);
        const base = `registrations/${encodeURIComponent(id)}/topicSubscriptions`;
        for (const topic of test || request.method === 'DELETE' ? ['quakes-m4', 'quakes-test'] : ['quakes-m4']) {
            const result = request.method === 'DELETE'
                ? await fcm(auth, `${base}/${topic}?allow_missing=true`, 'DELETE')
                : await fcm(auth, `${base}?topic_name=${topic}`, 'POST', {});
            if (!result.ok && result.status !== 409) return fail(result);
        }
        return reply(204);
    }
};
