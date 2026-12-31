// The rules around the networks: read a label, pool buyers' readings, decide what the app may say.
import { odds as oddsOf, present } from './nn.js'
export const DAY = 864e5
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2 }
const MON = 'janfebmaraprmayjunjulaugsepoctnovdec'
const D = String.raw`(\d{1,2})\s*[\/.\- ]\s*(\d{1,2}|[A-Za-z]{3,9})\s*[\/.\- ]\s*(\d{4}|\d{2})`
function toDate(m) {
  let mo = /\d/.test(m[2]) ? +m[2] : MON.indexOf(m[2].slice(0, 3).toLowerCase()) / 3 + 1, y = +m[3]; if (y < 100) y += 2000
  if (!(mo >= 1 && mo <= 12) || mo % 1 || +m[1] < 1 || +m[1] > 31) return null
  const d = new Date(y, mo - 1, +m[1]); return d.getMonth() === mo - 1 ? d : null
}
export function parseLabel(text) {
  const t = text.replace(/[|]/g, 'I'), out = { text }
  const digits = s => s.replace(/[Oo]/g, '0').replace(/[Il]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/\D/g, '')
  const lic = t.match(/(?:fssai|lic)[^\n]{0,24}?((?:[\dOoIlSB][ .]?){11,17})/i) || t.match(/\b((?:\d ?){14})\b/)
  if (lic) out.licence = digits(lic[1])
  const b = t.match(/(?:batch|lot)\s*(?:no|number)?\s*[.:\-]*\s*([A-Z0-9][A-Z0-9\/\-]{2,14})/i); if (b && /\d/.test(b[1])) out.batch = b[1].toUpperCase()
  const p = t.match(new RegExp(String.raw`(?:pkd|packed|packing|pkg|mfg|mfd|manufactured)[^\d\n]{0,18}` + D, 'i')); if (p) out.packed = toDate(p.slice(0, 4))
  const e = t.match(new RegExp(String.raw`(?:best before|use by|expiry|exp)[^\d\n]{0,14}` + D, 'i')); if (e) out.expiry = toDate(e.slice(0, 4))
  const days = t.match(/(?:best before|use within)[^\d\n]{0,14}(\d{1,3})\s*days/i), mons = t.match(/(?:best before|use within)[^\d\n]{0,14}(\d{1,2})\s*months?/i)
  if (!out.expiry && out.packed) { if (days) out.expiry = new Date(+out.packed + days[1] * DAY); else if (mons) { const d = new Date(out.packed); d.setMonth(d.getMonth() + +mons[1]); out.expiry = d } }
  const tds = t.match(/T\.?D\.?S\.?[^\d\n]{0,12}(\d{1,4})/i); if (tds) out.tdsClaim = +tds[1]
  out.saysRO = /\bR\.?O\.?\b|reverse osmosis/i.test(t)
  return out
}
// level: bad = a contradiction, warn = could not be seen, ok = fine
export function labelChecks(l, rows = [], now = new Date()) {
  const f = [], day = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  if (!l.licence) f.push(['warn', 'No food licence number seen', 'Look for “FSSAI Lic. No.” and 14 digits on the can.'])
  else if (l.licence.length !== 14) f.push(['warn', `Licence number has ${l.licence.length} digits, not 14`, 'The photo may have been misread. Check it on the can.'])
  else if (!/^[12]/.test(l.licence)) f.push(['bad', 'Licence number doesn’t start with 1 or 2', 'Real licences start with 1 and small-business registrations with 2.'])
  else if (2000 + +l.licence.slice(3, 5) > now.getFullYear()) f.push(['bad', 'Licence number claims a future year', `Digits 4 and 5 say 20${l.licence.slice(3, 5)}.`])
  else if (l.licence[0] === '2') f.push(['warn', 'This is a registration, not a full licence', 'It starts with 2. Ask the shop about it, and look it up.'])
  else f.push(['ok', 'Licence number has the right shape', 'A shape check only. Look it up to confirm it is real and for water.'])
  f.push(l.batch ? ['ok', `Batch ${l.batch}`, 'Used to match this can with other buyers’ readings.'] : ['warn', 'No batch number seen', 'Every can must carry one. If it’s missing on the can too, don’t buy it.'])
  const old = l.packed && +now - l.packed > 400 * DAY   // far more likely a misread digit than a real date
  if (old) f.push(['warn', `Packing date read as ${day(l.packed)}`, 'That looks misread. Check the date on the can.'])
  else if (l.packed && +l.packed > +now + DAY) f.push(['bad', `Packed in the future: ${day(l.packed)}`, 'The printed date can’t be right.'])
  else f.push(l.packed ? ['ok', `Packed ${day(l.packed)}`, ''] : ['warn', 'No packing date seen', 'Every can must carry one.'])
  if (!old && l.expiry && +l.expiry < +now - DAY) f.push(['bad', `Past its best-before date: ${day(l.expiry)}`, 'Ask for a fresher can.'])
  if (l.batch && l.packed) { const k = d => new Date(d).toDateString(); if (rows.some(r => r.batch === l.batch && r.packed && k(r.packed) !== k(l.packed))) f.push(['bad', 'Same batch number, two packing dates', 'Another buyer saw this batch with a different date.']) }
  const o = { bad: 0, warn: 1, ok: 2 }; return f.sort((a, b) => o[a[0]] - o[b[0]])
}
const near = (a, b) => { if (a === b) return true; if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d += a[i] !== b[i]; return d <= 1 }
const grams = s => { const t = ' ' + s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ', g = new Set(); for (let i = 0; i < t.length - 2; i++) g.add(t.slice(i, i + 3)); return g }
export function findSupplier(list, { licence, code, text }) {
  let s = code && list.find(x => x.code === code) || licence && list.find(x => near(x.licence, licence)); if (s) return s
  if (!text) return null
  const g = grams(text); let best = null, top = .75
  for (const x of list) { const n = grams(x.name); let k = 0; n.forEach(v => k += g.has(v)); if (k / n.size > top) { top = k / n.size; best = x } }
  return best
}
// Pool readings: one vote per buyer and batch, prefer this batch, drop outliers, notice a recent change.
// DBSCAN over (time, value): a tight burst of near-identical readings that disagrees with everyone else looks planted.
export function planted(rows) {
  if (rows.length < 8) return []
  const near = (a, b) => ((a.at - b.at) / (2.5 * 36e5)) ** 2 + (Math.log((a.can + 5) / (b.can + 5)) / .09) ** 2 <= 1, tag = new Map(); let c = 0
  for (const r of rows) { if (tag.has(r)) continue; let q = rows.filter(x => near(r, x)); if (q.length < 4) continue; c++; while (q.length) { const x = q.pop(); if (tag.has(x)) continue; tag.set(x, c); const m = rows.filter(y => near(x, y)); if (m.length >= 4) q.push(...m) } }
  const out = []
  for (let k = 1; k <= c; k++) { const g = rows.filter(r => tag.get(r) === k), rest = rows.filter(r => tag.get(r) !== k); if (g.length >= 4 && rest.length >= 4 && g.length < rows.length / 2) { const a = median(g.map(r => r.can)), days = rest.filter(r => Math.abs(r.at - g[0].at) < 12 * DAY), b = median((days.length >= 3 ? days : rest).map(r => r.can)); if (Math.max(a, b) / Math.max(1, Math.min(a, b)) > 1.6 && Math.abs(a - b) > 25) out.push(...g) } }
  return out
}
export function pool(rows, batch, now = Date.now()) {
  const fake = planted(rows.filter(r => now - r.at < 60 * DAY)); if (fake.length) rows = rows.filter(r => !fake.includes(r))
  const seen = new Set(), all = rows.filter(r => now - r.at < 60 * DAY).sort((a, b) => b.at - a.at).filter(r => { const k = r.by + '|' + (r.batch || ''); return !seen.has(k) && seen.add(k) })
  if (!all.length) return { n: 0, rows: [], dropped: fake, fake: fake.length }
  const same = batch ? all.filter(r => r.batch === batch) : []
  let use = same.length >= 3 ? same : all, changed = null
  if (use === all && all.length >= 6) { const a = median(all.slice(0, 3).map(r => r.can)), b = median(all.slice(3).map(r => r.can)); if (Math.abs(a - b) > 40 && Math.max(a, b) / Math.max(1, Math.min(a, b)) > 1.6) { changed = { from: b, to: a }; let k = 3; while (k < all.length && Math.abs(all[k].can - a) < Math.abs(all[k].can - b)) k++; use = all.slice(0, k) } }
  const m = median(use.map(r => r.can)), mad = median(use.map(r => Math.abs(r.can - m))), lim = Math.max(20, m * .25, 4.4 * mad)
  const keep = use.length > 2 ? use.filter(r => Math.abs(r.can - m) <= lim) : use, dropped = use.filter(r => !keep.includes(r))
  return { n: new Set(keep.map(r => r.by)).size, value: Math.round(median(keep.map(r => r.can))), latest: keep[0].at, sameBatch: !!batch && keep.every(r => r.batch === batch), rows: keep, dropped: [...dropped, ...fake], fake: fake.length, changed }
}
export const MIN_BUYERS = 3, MIN_TAP = 60
const KINDS = ['ro', 'tap', 'mix']
// Conformal rule: keep every kind of water the evidence can't rule out. Speak only when one is left. Two levels: strong and likely.
export function callOf(model, o, e) {
  if (Math.sqrt(e.lo * e.hi) < MIN_TAP && present(e).every(k => k === 'can')) return null   // too little salt in the tap for TDS alone
  for (const tier of ['strong', 'likely']) { const left = KINDS.filter((k, i) => o[k] >= 1 - model.cut[tier][i]); if (left.length === 1) return { call: left[0], tier } }
  return null
}
// tap: {lo, hi}. own: a reading the shopper just took. ev: strip, drop and foam results for this can.
export function decide(model, { pooled, own, tap, ev = {} }) {
  const value = own ?? (pooled?.n ? pooled.value : null), e = { ...ev, can: value ?? undefined, lo: tap.lo, hi: tap.hi }, have = present(e)
  if (!have.length) return { call: 'unsure', why: 'none', ev: e }
  const o = oddsOf(model, e), hit = callOf(model, o, e), lean = KINDS.reduce((a, b) => o[b] > o[a] ? b : a), base = { value, odds: o, lean, ev: e }
  if (own == null && pooled.n < MIN_BUYERS && have.every(k => k === 'can')) return { ...base, call: 'unsure', why: 'few' }
  return hit ? { ...base, ...hit } : { ...base, call: 'unsure', why: Math.sqrt(tap.lo * tap.hi) < 150 ? 'lowtap' : tap.hi / tap.lo > 3 ? 'widetap' : 'between' }
}

// How a supplier's readings moved: a sudden jump, a slow climb, or steady. Fits a step and a straight line and keeps the better one.
export function trend(rows, now = Date.now()) {
  const p = rows.map(r => ({ d: -(now - r.at) / DAY, v: r.can })).sort((a, b) => a.d - b.d); if (p.length < 7 || p.at(-1).d - p[0].d < 14) return { kind: 'short' }
  const off = (list, f) => list.reduce((t, q) => t + Math.min(60, Math.abs(q.v - f(q))), 0)
  let step = { e: Infinity }
  for (let i = 3; i <= p.length - 3; i++) { const a = median(p.slice(0, i).map(q => q.v)), b = median(p.slice(i).map(q => q.v)), e = off(p.slice(0, i), () => a) + off(p.slice(i), () => b); if (e < step.e) step = { e, from: a, to: b, days: Math.round(-p[i].d) } }
  const sl = []; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[j].d - p[i].d > 2) sl.push((p[j].v - p[i].v) / (p[j].d - p[i].d))
  const m = median(sl), c = median(p.map(q => q.v - m * q.d)), line = off(p, q => m * q.d + c), from = Math.max(0, m * p[0].d + c), to = m * p.at(-1).d + c
  const big = (a, b) => Math.abs(a - b) > 35 && Math.max(a, b) / Math.max(1, Math.min(a, b)) > 1.6
  if (big(step.from, step.to) && step.e < line * .8) return { kind: 'jump', from: Math.round(step.from), to: Math.round(step.to), days: step.days }
  if (big(from, to)) return { kind: to > from ? 'climb' : 'fall', from: Math.round(from), to: Math.round(to), days: Math.round(p.at(-1).d - p[0].d), slope: m, base: c }
  return { kind: 'steady' }
}
