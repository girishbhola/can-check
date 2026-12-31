import fs from 'fs'; import assert from 'assert'
import { trend, parseLabel, labelChecks, pool, decide, findSupplier, DAY } from '../lib/check.js'
const V = JSON.parse(fs.readFileSync(new URL('../models/verdict.json', import.meta.url))), now = Date.now(), at = (v, r = {}) => ({ can: v, at: now - DAY, by: 'u' + Math.random(), batch: 'B1', ...r })
const L = parseLabel('NEEL\nFSSAI Lic. No. 1992 5000 0000 11\nBatch No: NW-2712\nPacked on: 27/12/2026\nBest before 6 months from packing\nTDS: 40')
assert.equal(L.licence, '19925000000011'); assert.equal(L.batch, 'NW-2712'); assert.equal(L.packed.getDate(), 27); assert.equal(L.expiry.getMonth(), 5); assert.equal(L.tdsClaim, 40)
assert.equal(parseLabel('Mfg. Date 05-Nov-26').packed.getMonth(), 10); assert.equal(parseLabel('Packed 31/02/2026').packed, null); assert.equal(parseLabel('hello').licence, undefined)
const lv = (o, rows) => labelChecks(o, rows, new Date(2026, 11, 30)).filter(x => x[0] === 'bad').map(x => x[1])
assert.deepEqual(lv(L), []); assert.equal(lv({ ...L, licence: '39925000000011' }).length, 1); assert.equal(lv({ ...L, licence: '19931000000011' }).length, 1)
assert.equal(lv({ ...L, expiry: new Date(2026, 10, 1) }).length, 1); assert.equal(lv(L, [{ batch: 'NW-2712', packed: '2026-12-20' }]).length, 1); assert.equal(lv(L, [{ batch: 'NW-2712', packed: '2026-12-27T00:00' }]).length, 0)
assert.equal(lv({ ...L, packed: new Date(2020, 11, 28), expiry: new Date(2021, 5, 28) }).length, 0)   // a misread year never becomes an accusation
const tap = { lo: 410, hi: 410 }, d = (rows, o = {}) => decide(V, { pooled: pool(rows, 'B1'), tap, ...o })
assert.equal(d([38, 41, 36].map(v => at(v))).call, 'ro'); assert.equal(d([386, 402, 391].map(v => at(v))).call, 'tap'); assert.equal(d([]).why, 'none'); assert.equal(d([at(38)]).why, 'few')
assert.equal(d([210, 220, 214].map(v => at(v))).call, 'mix'); assert.equal(d([], { own: 38 }).call, 'ro')
assert.equal(d([60, 62, 66].map(v => at(v)), { tap: { lo: 90, hi: 90 } }).why, 'lowtap')
for (const v of [5, 20, 45]) assert.equal(d([], { own: v, tap: { lo: 25, hi: 25 } }).call, 'unsure')   // lowest tap levels never get an answer
const R = (f, n) => Array.from({ length: n }, (_, i) => at(f(i * 4), { at: now - i * 4 * DAY }))
assert.equal(trend(R(k => k < 8 ? 220 : 50, 13)).kind, 'jump'); assert.equal(trend(R(k => 110 - k * 1.5, 13)).kind, 'climb'); assert.equal(trend(R(() => 40, 13)).kind, 'steady'); assert.equal(trend(R(() => 40, 3)).kind, 'short')
let p = pool([38, 41, 36, 39, 390].map(v => at(v)), 'B1'); assert.equal(p.n, 4); assert.equal(p.dropped.length, 1)              // one fake entry is ignored
p = pool(Array.from({ length: 9 }, () => at(400, { by: 'bad' })).concat([38, 41, 36].map(v => at(v))), 'B1'); assert.ok(p.value < 60)   // one person can't stuff the votes
p = pool([at(214), at(232), at(221), ...[52, 47, 55, 49].map(v => at(v, { at: now - 20 * DAY, batch: 'B0' }))], 'Bx'); assert.ok(p.changed && p.value > 200)
const S = [{ name: 'Neelpankh Water', licence: '19925000000011', code: 'X' }]; assert.ok(findSupplier(S, { licence: '19925000000017' })); assert.ok(findSupplier(S, { text: 'NEELPANKH WATER 20 L' })); assert.ok(!findSupplier(S, { text: 'Other Water' }))
// low-salt city: strips can expose tap water, but nothing here should wrongly confirm RO
const low = { lo: 120, hi: 120 }; assert.equal(d([], { own: 118, tap: low, ev: { cc: 2, tc: 2, ch: 2, th: 2 } }).call, 'tap'); for (const o of [90, 118, 140]) assert.notEqual(d([], { own: o, tap: low }).call, 'ro')
// a burst of planted good readings is ignored; honest same-day readings are not
p = pool([...R(i => 410 + i % 7, 10), ...[31, 30, 32, 31, 30].map((v, i) => at(v, { at: now - DAY - i * 6e5 }))]); assert.equal(p.fake, 5); assert.ok(p.value > 390)
assert.equal(pool([...R(i => 40 + i % 5, 10), ...[41, 40, 42, 41].map((v, i) => at(v, { at: now - DAY - i * 6e5 }))]).fake, 0)
const G = JSON.parse(fs.readFileSync(new URL('../data/cities.json', import.meta.url))); assert.equal(Object.keys(G.states).length, 36); const all = Object.values(G.states).flat(); assert.ok(all.length > 3400 && new Set(all.map(c => c[0])).size === all.length && all.every(c => c[2] > 6 && c[2] < 37 && c[3] > 68 && c[3] < 98 && c[5] > 30 && c[5] < 3000)); assert.ok(Object.keys(G.tap).every(k => Object.values(G.states).flat().some(c => c[0] === k)))
console.log('all logic checks passed')
