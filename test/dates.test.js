import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDay } from '../src/dates.js';

test('date inputs: plain days and full timestamps keep the day, empty is no limit, anything else is invalid', () => {
    assert.equal(parseDay('2026-12-02'), '2026-12-02');
    assert.equal(parseDay('2026-12-02T00:00:00Z'), '2026-12-02');
    assert.equal(parseDay('2026-12-02T18:30:00.000+03:00'), '2026-12-02');
    assert.equal(parseDay(' 2026-12-02 '), '2026-12-02');
    for (const v of [undefined, null, '', '   ']) assert.equal(parseDay(v), null, JSON.stringify(v));
    for (const v of ['12/02/2026', '2026-13-01', '2026-02-30', 'tomorrow', '2026-12-2', '20261202']) assert.equal(parseDay(v), undefined, v);
});
