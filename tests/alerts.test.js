import test from 'node:test';
import assert from 'node:assert/strict';
import { alertText, findNew } from '../assets/js/alerts.js';

const q = { id: 'a', time: 1_000_000, lat: 8.8, lon: 126.55, place: 'X' };

test('alertText adds distance only when location is known', () => {
    assert.equal(alertText(q, null), 'X');
    assert.equal(alertText(q, { lat: 8.8, lon: 126.55 }), 'X (0 km from you)');
});

test('findNew skips seen, cross-source duplicates and old quakes', () => {
    assert.equal(findNew([q], [], 1_000_000).length, 1);
    assert.equal(findNew([q], [q], 1_000_000).length, 0);
    assert.equal(findNew([{ ...q, id: 'b', time: 1_030_000 }], [q], 1_030_000).length, 0);
    assert.equal(findNew([q], [], 5_000_000).length, 0);
});
