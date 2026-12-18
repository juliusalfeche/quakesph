// QuakesPH: wires the data, the map and the page together.

import { ALERT_MIN_MAG, DEFAULTS, LIST_PAGE_SIZE, PERIODS, REFRESH_MS, START_YEAR } from './config.js';
import { fetchQuakes } from './api.js';
import { filterByMag, normalizeUsgs, summarize } from './quakes.js';
import { createQuakeMap } from './map.js';
import * as ui from './ui.js';
import { findNew, showAlert, supported } from './alerts.js';
import { disablePush, enablePush, pushReady, saveLocation } from './push.js';
import { copyrightYears, formatClockPHT, haversineKm } from './utils.js';

const PLATES_URL = 'assets/data/plates-ph.json';
const PREFS_KEY = 'quakesph:prefs';
const MAG_OPTIONS = ['0', '4', '5', '6', '7'];
const BASEMAP_OPTIONS = ['dark', 'satellite', 'streets'];
const ALERTS_KEY = 'quakesph:alerts';
const LOCATE_KEY = 'quakesph:located';   // only a yes/no flag, never the coordinates

const $ = (id) => document.getElementById(id);

// ---------- remembered settings (stays on this device) ----------
function loadPrefs() {
    try {
        const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
        return {
            period: saved.period in PERIODS ? saved.period : DEFAULTS.period,
            minMag: MAG_OPTIONS.includes(saved.minMag) ? saved.minMag : DEFAULTS.minMag,
            basemap: BASEMAP_OPTIONS.includes(saved.basemap) ? saved.basemap : DEFAULTS.basemap,
            plates: typeof saved.plates === 'boolean' ? saved.plates : DEFAULTS.plates
        };
    } catch {
        return { ...DEFAULTS };
    }
}

function savePrefs() {
    try {
        const { period, minMag, basemap, plates } = state;
        localStorage.setItem(PREFS_KEY, JSON.stringify({ period, minMag, basemap, plates }));
    } catch { /* storage can be blocked; the app still works */ }
}

// ---------- state ----------
const state = {
    ...loadPrefs(),
    quakes: [],
    shown: LIST_PAGE_SIZE,
    user: null,            // { lat, lon } only lives in memory, never saved or sent anywhere
    controller: null,
    lastLoad: 0,
    signature: ''
};

let map = null;
let hint = '';   // the starting text under the buttons

// ---------- alerts ----------
let seen = null;        // null until the first check, so old quakes are never announced
let testQuake = null;   // dummy entry, only via ?test

async function checkAlerts() {
    if (!$('alerts').checked || pushReady()) return;   // push covers it once set up
    try {
        // Its own request, so the period and magnitude filters do not change what alerts you.
        const { quakes, failed, total } = await fetchQuakes({ period: 'hour', minMag: ALERT_MIN_MAG });
        if (failed.length === total) return;
        const fresh = seen ? findNew(quakes, seen) : [];
        seen = [...(seen ?? []), ...(seen ? fresh : quakes)].slice(-500);
        for (const q of fresh.slice(0, 5).reverse()) await showAlert(q, state.user);
    } catch (error) {
        console.warn('Alert check failed:', error);
    }
}

function saveAlerts(on) {
    try { localStorage.setItem(ALERTS_KEY, on ? '1' : '0'); } catch { /* blocked storage */ }
}

// If location was already allowed, use it for "km from you" without asking again.
async function restoreLocation() {
    try {
        const permission = await navigator.permissions.query({ name: 'geolocation' });
        if (permission.state === 'granted') locate({ auto: true });
    } catch { /* not supported: the button still works */ }
}

async function toggleAlerts(box) {
    if (box.checked) {
        const answer = supported() ? await Notification.requestPermission() : 'unsupported';
        if (answer !== 'granted') {
            box.checked = false;
            ui.setNotice(answer === 'unsupported'
                ? 'This browser cannot show notifications. On iPhone, add QuakesPH to your Home Screen first.'
                : 'Notifications are not allowed. Turn them on in your browser\u2019s site settings.');
            saveAlerts(false);
            return;
        }
    }
    seen = null;
    saveAlerts(box.checked);
    if (pushReady()) {
        const turningOn = box.checked;
        try {
            if (turningOn) {
                await enablePush();
                ui.setNotice('');
                if (state.user) await saveLocation(state.user);
                else restoreLocation();
            } else await disablePush();
        } catch (error) {
            box.checked = !turningOn;   // show what is really true
            saveAlerts(box.checked);
            ui.setNotice(`Get Notified could not be turned ${turningOn ? 'on' : 'off'}. Please try again.`);
            console.warn(error);
        }
    }
    checkAlerts();
}

// A dummy record in USGS format, so it passes through the real parser.
function dummyQuake() {
    const coordinates = [126.55, 8.80, 10];
    const id = `test${Date.now()}`;
    const [quake] = normalizeUsgs({ features: [{ id, geometry: { coordinates },
        properties: { mag: 5.2, time: Date.now(), place: '27 km E of Marihatag, Philippines' } }] });
    return quake;
}

// Only on ?test pages: shows whether this device is signed up and when a push last arrived.
async function showDebug() {
    let last = 'never';
    try {
        const hit = await (await caches.open('quakesph-debug')).match('./last-push');
        if (hit) last = `${formatClockPHT(Number(await hit.text()))} PHT`;
    } catch { /* ignore */ }
    const [fid, test] = (localStorage.getItem('quakesph:push-id') ?? '').split('|');
    $('debug').textContent = `Push status: permission ${Notification.permission}, signed up: ${fid ? `${fid.slice(0, 8)}\u2026 (test group: ${test})` : 'no'}, last push received: ${last}`;
}

function sendTest() {
    if (!$('alerts').checked || Notification.permission !== 'granted') {
        ui.setDistance('Turn on Get Notified first, then send the test.');
        return;
    }
    ui.setDistance('Test in 5 seconds.');
    setTimeout(async () => {
        const quake = dummyQuake();
        testQuake = quake;
        render();
        try {
            await showAlert(quake, state.user, { test: true });
            ui.setDistance('The browser accepted the notification. If you see none, check your system notification settings.');
        } catch (error) {
            ui.setDistance(`Notification failed: ${error.message}`);
        }
        setTimeout(() => { if (testQuake === quake) { testQuake = null; render(); } }, 60_000);
    }, 5000);
}

// ---------- drawing ----------
function updateDistance() {
    const latest = state.quakes[0];
    if (!state.user || !state.lastLoad) return;   // render() shows it once quakes have loaded
    if (!latest) {
        ui.setDistance('No recent quakes to measure from.');
        map?.clearUser();
        return;
    }
    const km = Math.round(haversineKm(state.user.lat, state.user.lon, latest.lat, latest.lon));
    ui.setDistance(`The latest quake (M${latest.mag.toFixed(1)}) was ${km.toLocaleString('en-US')} km from you.`);
}

function render({ redrawMap = true } = {}) {
    const quakes = testQuake ? [{ ...testQuake, place: `TEST: ${testQuake.place}` }, ...state.quakes] : state.quakes;
    const summary = summarize(quakes);
    ui.renderStats(summary, PERIODS[state.period].label);
    ui.renderLegend(summary.counts);
    ui.renderList(quakes, state.shown);
    if (redrawMap) {
        map?.render(quakes, { latestId: summary.latest?.id, popupFor: ui.buildPopup });
        if (state.user) map?.showUser(state.user.lat, state.user.lon, summary.latest);
    }
    updateDistance();
}

// ---------- loading data ----------
async function load({ background = false } = {}) {
    state.controller?.abort();
    const controller = new AbortController();
    state.controller = controller;

    if (!background) {
        ui.setStatus('Loading earthquakes\u2026', 'loading');
        ui.setBusy(true);
    }

    try {
        const { quakes, failed, total } = await fetchQuakes({
            period: state.period, minMag: Number(state.minMag), signal: controller.signal
        });
        if (controller !== state.controller) return;

        if (failed.length === total) {
            // Nothing could be reached. Keep whatever is already on screen.
            ui.setStatus('Could not reach the seismic networks. Check your connection and try again.', 'error');
            ui.setUpdated('Offline?');
            return;
        }

        state.quakes = filterByMag(quakes, Number(state.minMag));
        state.lastLoad = Date.now();
        const signature = state.quakes.map((q) => q.id).join('|');
        const changed = signature !== state.signature;
        state.signature = signature;

        ui.setStatus('', 'info');
        ui.setNotice(failed.length ? `${failed.join(' and ')} could not be reached, so some quakes may be missing.` : '');
        ui.setUpdated(`Updated ${formatClockPHT(state.lastLoad)} PHT`);
        render({ redrawMap: changed || !background });
    } catch (error) {
        if (error?.name === 'AbortError') return;
        console.error(error);
        ui.setStatus('Something went wrong while loading quakes.', 'error');
    } finally {
        if (controller === state.controller) ui.setBusy(false);
    }
}

// ---------- controls ----------
function syncForm() {
    document.querySelector(`input[name="period"][value="${state.period}"]`).checked = true;
    document.querySelector(`input[name="mag"][value="${state.minMag}"]`).checked = true;
    document.querySelector(`input[name="basemap"][value="${state.basemap}"]`).checked = true;
    $('plates').checked = state.plates;
}

function onFilterChange(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.id === 'alerts') { toggleAlerts(input); return; }

    if (input.name === 'period') state.period = input.value;
    else if (input.name === 'mag') state.minMag = input.value;
    else if (input.name === 'basemap') { state.basemap = input.value; ui.setMapNotice(''); map?.setBasemap(state.basemap); }
    else if (input.name === 'plates') { state.plates = input.checked; map?.setPlates(state.plates, PLATES_URL); }

    savePrefs();
    if (input.name === 'period' || input.name === 'mag') {
        state.shown = LIST_PAGE_SIZE;
        load();
    }
}

function locate({ auto = false } = {}) {
    const button = $('locate');
    if (!('geolocation' in navigator)) {
        ui.setDistance('Your browser cannot share its location.');
        return;
    }
    button.disabled = true;
    if (!auto) ui.setDistance('Finding your location\u2026');
    navigator.geolocation.getCurrentPosition(
        (position) => {
            state.user = { lat: position.coords.latitude, lon: position.coords.longitude };
            button.disabled = false;
            try { localStorage.setItem(LOCATE_KEY, '1'); } catch { /* blocked storage */ }
            if ($('alerts').checked && pushReady()) saveLocation(state.user);
            button.querySelector('span').textContent = 'Update my Location';
            const latest = state.quakes[0] ?? null;
            map?.showUser(state.user.lat, state.user.lon, latest, { fit: !auto });
            updateDistance();
        },
        (error) => {
            button.disabled = false;
            if (error.code === 1) { try { localStorage.removeItem(LOCATE_KEY); } catch { /* blocked storage */ } }
            if (auto) { ui.setDistance(hint); return; }
            ui.setDistance(error.code === 1
                ? 'Location permission was blocked. Allow it in your browser\u2019s site settings to see distances.'
                : 'Could not get your location. Please try again.');
        },
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
}

// ---------- start ----------
function start() {
    ui.applyMagnitudeColors();
    $('copyright-years').textContent = copyrightYears(START_YEAR);
    syncForm();

    map = createQuakeMap($('map'), { onTileTrouble: () => ui.setMapNotice('Map tiles are not loading. Check your connection or try another map style.') });
    if (map) {
        map.setBasemap(state.basemap);
        map.setPlates(state.plates, PLATES_URL);
    } else {
        ui.showMapFallback();
    }

    $('controls').addEventListener('change', onFilterChange);
    $('filters').addEventListener('submit', (event) => event.preventDefault());
    $('locate').addEventListener('click', locate);
    $('reset-view').addEventListener('click', () => map?.resetView());
    $('retry').addEventListener('click', () => load());
    $('more').addEventListener('click', () => { state.shown += LIST_PAGE_SIZE; render({ redrawMap: false }); });
    $('quake-list').addEventListener('click', (event) => {
        const row = event.target.closest('.quake__main');
        if (!row) return;
        map?.focusQuake(row.dataset.id);
        $('map').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    });

    // Refresh every minute, but not while the tab is hidden.
    setInterval(() => {
        if (!document.hidden) load({ background: true });
        checkAlerts();   // also runs in a background tab
    }, REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - state.lastLoad > REFRESH_MS) load({ background: true });
    });

    load();

    let wanted = false;
    try { wanted = localStorage.getItem(ALERTS_KEY) === '1'; } catch { /* blocked storage */ }
    $('alerts').checked = wanted && supported() && Notification.permission === 'granted';
    let remembered = false;
    try { remembered = localStorage.getItem(LOCATE_KEY) === '1'; } catch { /* blocked storage */ }
    hint = $('distance').textContent;
    if (remembered || $('alerts').checked) restoreLocation();   // no tap needed on return visits
    if ($('alerts').checked) checkAlerts();
    if ($('alerts').checked && pushReady()) enablePush().catch(console.warn);
    const testing = new URLSearchParams(location.search).has('test');
    $('test-usgs').hidden = !testing;
    $('test-usgs').addEventListener('click', sendTest);
    if (testing) {
        $('debug').hidden = false;
        showDebug();
        setInterval(showDebug, 5000);
        document.addEventListener('visibilitychange', showDebug);
    }

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Offline mode unavailable:', error));
    }
}

start();
