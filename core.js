// Shared by every tab: data, the loaded networks, and the can being checked right now.
import { loadMeter } from './lib/nn.js'
import { DAY, pool, decide, trend } from './lib/check.js'
import * as store from './lib/store.js'
export { store, DAY }
export const $ = id => document.getElementById(id), json = u => fetch(u).then(r => { if (!r.ok) throw new Error('Could not load ' + u); return r.json() })
// el('p', 'text', 'class') or el('div', [children], 'class'). Text is always set as text, never as markup.
export const el = (tag, kids, cls, more) => { const e = document.createElement(tag); if (Array.isArray(kids)) e.append(...kids.filter(k => k != null && k !== false)); else if (kids != null) e.textContent = kids; if (cls) e.className = cls; if (more) Object.assign(e, more); return e }
const ICON = { ro: '<path d="M4 17l8 8L28 7"/>', tap: '<path d="M6 6l20 20M26 6L6 26"/>', mix: '<path d="M5 12c5-6 8 5 13 0s6-2 9-2M5 23c5-6 8 5 13 0s6-2 9-2"/>', unsure: '<path d="M10 11a6 6 0 1 1 8 6c-2 1-2 2-2 4M16 27v.1"/>', ok: '<path d="M4 17l8 8L28 7"/>', bad: '<path d="M6 6l20 20M26 6L6 26"/>', warn: '<path d="M16 5v14M16 26v.1"/>', todo: '<circle cx="16" cy="16" r="10" stroke-dasharray="5 6"/>' }
export const icon = k => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`; return t.content.firstChild }
export const ago = t => { const d = Math.floor((Date.now() - t) / DAY); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago' }
export const svg = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild }
export const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('This browser can’t open that picture. Try a JPG or PNG, or a screenshot of it.')); i.src = src })
export function canvasOf(src, w, h, max) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height); return c }

const [prices, geo, real, directory, verdict, meterScores] = await Promise.all([fetch('data/prices.json', { cache: 'no-store' }).then(r => r.json()).catch(() => ({ offers: [] })), json('data/cities.json'), json('data/real.json'), json('data/brands.json'), json('models/verdict.json'), json('models/meter-scores.json')])
export { prices, geo, real, directory, verdict, meterScores }
// the two meter networks are large, so they load the first time a meter photo is used
let nets = null; export const loadMeters = () => nets ??= Promise.all([json('models/meter-cnn.json'), json('models/meter-cnn-2.json').catch(() => null)]).then(a => a.filter(Boolean).map(loadMeter)).catch(e => { nets = null; throw e })
const az = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
export const byName = (a, b) => az.compare(a.name ?? a, b.name ?? b)
export const brands = [...real.brands].sort(byName)
function asBrand(x) { return brands.find(b => b.name === x.name) || { id: 'b-' + x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: x.name, maker: x.maker || x.place } }
// every brand on record as sold in 20-litre cans
export const sold = directory.groups[0].items.map(asBrand)
export const known = directory.groups.filter(g => ['can', 'bottle', 'local', 'lic'].includes(g.id)).flatMap(g => g.items.map(asBrand))
// a price is shown only while it has been seen on the seller's page in the last 30 days
export const offers = name => prices.offers.filter(o => (!name || o.brand === name) && Date.now() - new Date(o.seen + 'T23:59:00+05:30') < 30 * DAY).sort((a, b) => a.price - b.price)
export const rupees = l => l.length ? '₹' + l[0].price + (l.at(-1).price > l[0].price ? '–' + l.at(-1).price : '') : ''
export const S = { cur: null, net: { suppliers: [], readings: [] } }
export const isBrand = id => sold.some(b => b.id === id)
export const suppliers = () => { const seen = new Set(); return [...S.net.suppliers, ...store.known(), ...brands].filter(s => !seen.has(s.id) && seen.add(s.id)) }
export const rowsFor = id => [...(store.shared ? [] : store.mine()), ...S.net.readings].filter(r => r.supplier === id)
export const reportsFor = id => store.reports().filter(r => r.supplier === id)
// Where the shopper is. Each place: [id, name, latitude, longitude, people, groundwater estimate, its uncertainty].
export const states = Object.keys(geo.states), citiesIn = st => geo.states[st] || [], places = states.flatMap(s => citiesIn(s).map(c => [...c, s]))
const place = { state: '' }
export const city = () => place
export function setCity(id, tell = true) { const c = places.find(x => x[0] === id); if (!c) return; Object.assign(place, { id, name: c[1], lat: c[2], lon: c[3], people: c[4], est: c[5], sd: c[6], state: c[7] }); if (tell) { store.prefs.city = id; store.savePrefs(); changed() } }
setCity('delhi', false)
export const nearest = (lat, lon) => { const km = c => 111.2 * Math.hypot(c[2] - lat, (c[3] - lon) * Math.cos(lat * Math.PI / 180)), near = places.map(c => [km(c), c]).sort((a, b) => a[0] - b[0]), big = near.filter(x => x[0] < 9).sort((a, b) => b[1][4] - a[1][4])[0] || near[0]; return { km: big[0], id: big[1][0], name: big[1][1], state: big[1][7] } }
export const where = () => place.name.replace(/ \(.*/, '') + (place.state === place.name ? '' : ', ' + place.state)
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1]
export function tapLevel() {
  const own = store.prefs.taps?.[place.id]; if (own) return { lo: own, hi: own, text: 'your tap' }
  const t = S.net.readings.filter(r => r.city === place.id && r.tap).map(r => r.tap); if (t.length >= 3) return { lo: med(t), hi: med(t), text: 'local tap' }
  const g = geo.tap[place.id]; if (g) return { lo: g[0], hi: g[1], text: 'published tap range', src: g[2] }
  // no tap figure: the groundwater estimate with its 80% range, stretched down because piped water is often river water
  return { lo: Math.round(place.est * Math.exp(-1.28 * place.sd) * .6 / 10) * 10 || 10, hi: Math.round(place.est * Math.exp(1.28 * place.sd) / 10) * 10, text: 'estimated tap', guess: true }
}
export const tapText = t => t.lo === t.hi ? `${t.text} ${t.lo}` : `${t.text} ${t.lo}–${t.hi}`
export function judge(id, { batch, own, ev } = {}) { const rows = rowsFor(id), pooled = pool(rows, batch), tap = tapLevel(id); return { rows, pooled, tap, trend: trend(rows.filter(r => !pooled.dropped.includes(r))), ...decide(verdict, { pooled, own, tap, ev }) } }
const NAME = { ro: 'RO water', tap: 'tap water', mix: 'RO mixed with tap' }
export const callText = v => v.call === 'unsure' ? 'Can’t tell yet' : (v.tier === 'strong' ? 'Looks like ' : 'Probably ') + NAME[v.call], leanText = v => NAME[v.lean], tone = v => v.call === 'mix' ? 'unsure' : v.call
// Tabs listen for this and redraw themselves.
const subs = []; export const onChange = f => subs.push(f); export const changed = () => subs.forEach(f => f())
export const go = v => { location.hash = v }
