import { $, el, icon, ago, S, store, suppliers, judge, tapText, reportsFor, brands, known, offers, rupees, prices, isBrand, callText, tone, onChange, city, where, DAY } from '../core.js'
import { brandDirectory } from '../lib/directory.js'
import { brandCan } from '../lib/brand.js'
import { replay } from '../lib/motion.js'
import { trendChart } from '../lib/draw.js'
import { forecast } from '../lib/smart.js'
import { shopCard, complaint } from '../lib/cards.js'
import { hasKey, mapsLink, finder } from '../lib/places.js'
import { checkSupplier, tdsOf } from './check.js'
const RANK = { ro: 0, mix: 1, unsure: 1, tap: 2 }, MOVE = { jump: t => `jumped ${t.from} to ${t.to}`, climb: t => `creeping up, ${t.from} to ${t.to}`, fall: t => `falling, ${t.from} to ${t.to}`, steady: () => 'steady', short: () => 'too few to say' }
const inCity = s => !isBrand(s.id) || [...store.mine(), ...S.net.readings].some(r => r.supplier === s.id) ? (s.city || [...store.mine(), ...S.net.readings].find(r => r.supplier === s.id)?.city) === city().id : false
brandDirectory(name => checkSupplier(known.find(b => b.name === name)))
const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long' }), day = d => fmt.format(new Date(d + 'T12:00:00+05:30'))
for (const b of brands) {
  const t = tdsOf(b), o = offers(b.name), rs = el('span', rupees(o) || 'No current price', 'rs'), li = el('li', [brandCan(b, t, true), el('div', [el('b', b.name), el('span', b.maker, 'note')]), rs, el('span', o.length > 1 ? `${o.length} sellers` : o.length ? o[0].seller : 'None confirmed in the last 30 days', 'note'), el('span', t ? `${t} mg/L TDS in a lab test, before March 2017` : 'No published TDS found for its jars', 'note'), el('div', [el('button', 'Check', 'small', { onclick: () => checkSupplier(b) })], 'row')])
  li.dataset.rise = ''; li.style.setProperty('--i', brands.indexOf(b)); $('b-list').append(li)
}
// every confirmed price as a dot; tap one for the seller
{
  const all = offers(), names = [...new Set(all.map(o => o.brand))].sort((x, y) => offers(x)[0].price - offers(y)[0].price), top = Math.ceil(Math.max(100, ...all.map(o => o.price)) / 50) * 50; $('pricesec').hidden = !all.length
  const pickOffer = (o, d) => { for (const x of $('plot').querySelectorAll('button')) x.classList.toggle('on', x === d); $('plot-say').replaceChildren(el('b', `₹${o.price}`), el('span', [`${o.brand}, ${o.city}. `, el('a', o.seller, '', { href: o.url, target: '_blank', rel: 'noopener' }), `. Seen ${day(o.seen)}.${o.deposit ? ` Add a refundable ₹${o.deposit} deposit if you have no empty jar.` : ''}`])); replay($('plot-say'), 'swapin') }
  $('plot').append(...names.map((n, i) => { const l = offers(n), span = el('i'); span.style.cssText = `left:${l[0].price / top * 100}%;width:${(l.at(-1).price - l[0].price) / top * 100}%`; const row = el('li', [el('b', n), el('div', [span, ...l.map(o => { const d = el('button', '', '', { type: 'button', ariaLabel: `${n} ₹${o.price}, ${o.seller}, ${o.city}`, onclick: () => pickOffer(o, d) }); d.style.left = o.price / top * 100 + '%'; return d })], 'prow'), el('span', rupees(l))]); row.style.setProperty('--i', i); return row }))
  $('plot-ax').append(...[0, .5, 1].map(k => el('span', '₹' + top * k))); if (all.length) { const o = all.find(x => x.city.includes(city().name.split(' (')[0])) || all[0], d = [...$('plot').querySelectorAll('button')].find(x => x.ariaLabel.includes(o.seller) && x.ariaLabel.startsWith(o.brand)); pickOffer(o, d) }
  $('price-day').textContent = prices.checked ? `Checked ${day(prices.checked.slice(0, 10))}` : ''
}

// real shops, live from Google Maps
let F = null, found = [], at = ''
async function more() {
  const b = $('g-go'); b.disabled = true; $('g-say').textContent = 'Asking Google Maps…'
  try { F ??= finder(where()); const n = await F.next(); found.push(...n); $('g-say').textContent = found.length ? `${found.length} shops so far.` : F.more ? 'None in this search. Try the next one.' : 'Google Maps found none here.' } catch (e) { $('g-say').textContent = e instanceof TypeError ? 'Google Maps can’t be reached from this page. Open the search in Google Maps instead.' : e.message }
  b.disabled = false; b.textContent = 'Load more'; b.hidden = !F?.more; real()
}
function real() {
  if (at !== city().id) { at = city().id; F = null; found = []; $('g-go').textContent = `Find shops in ${city().name}`; $('g-say').textContent = ''; $('g-go').hidden = !hasKey }
  $('g-link').href = mapsLink(where()); $('g-link').textContent = `Open ${city().name} water can shops in Google Maps`; $('g-link').className = hasKey ? '' : 'btn'; $('g-credit').hidden = !found.length
  $('g-list').replaceChildren(...found.map(p => { const n = store.mine().filter(r => r.shop === p.id).length; return el('li', [el('div', [el('b', p.name), el('span', p.address, 'note'), n > 0 && el('span', `You’ve added ${n} reading${n > 1 ? 's' : ''} here`, 'note')]), el('div', [el('button', 'Check a can here', 'small', { onclick: () => { S.shop = { id: p.id, name: p.name }; location.hash = 'check'; $('status').textContent = `At ${p.name}. Scan the can’s label.`; scrollTo(0, 0) } }), el('a', 'Map', 'small btn alt', { href: p.url, target: '_blank', rel: 'noopener' })], 'row')]) }))
}
$('g-go').onclick = more

export function draw() {
  real(); $('s-head').textContent = `Suppliers measured in ${city().name}`
  const sort = $('s-sort').value, only = $('s-show').value, here = suppliers().filter(inCity)
  const list = here.map(s => ({ s, j: judge(s.id), bad: reportsFor(s.id) })).filter(x => !only || (only === 'ro' ? x.j.call === 'ro' : x.j.call === 'tap' || x.j.call === 'mix' || x.bad.length))
  const by = { best: (a, b) => (a.j.value == null) - (b.j.value == null) || RANK[a.j.call] - RANK[b.j.call] || a.bad.length - b.bad.length || b.j.pooled.n - a.j.pooled.n, cheap: (a, b) => (a.s.price ?? 1e9) - (b.s.price ?? 1e9), most: (a, b) => b.j.pooled.n - a.j.pooled.n }[sort]
  $('filters').hidden = here.length < 2
  $('s-list').replaceChildren(...list.sort(by).map(({ s, j, bad }) => {
    const d = el('details', null, 'shop'); d.open = S.openShop === s.id; d.id = 'shop-' + s.id
    const tag = el('span', [icon(j.call), { ro: 'RO', tap: 'Tap', mix: 'Mixed', unsure: 'Can’t tell' }[j.call]], 'tag ' + tone(j)), move = ['jump', 'climb'].includes(j.trend.kind)
    d.append(el('summary', [el('b', s.name), tag, el('span', [j.value != null ? `${j.value} ppm` : 'Not measured', s.price ? `₹${s.price}` : null, j.pooled.n ? `${j.pooled.n} buyer${j.pooled.n > 1 ? 's' : ''}` : null, j.pooled.fake ? 'planted readings found' : null, move ? MOVE[j.trend.kind](j.trend) : null, bad.length ? `${bad.length} problem${bad.length > 1 ? 's' : ''}` : null].filter(Boolean).join('  ·  '), 'note sub')]))
    const fill = () => {
      if (d.dataset.full) return; d.dataset.full = 1
      const box = el('div', null, 'chart'), groups = new Map(); j.rows.filter(r => !j.pooled.dropped.includes(r)).forEach(r => { const k = r.batch || 'No batch number'; (groups.get(k) || groups.set(k, []).get(k)).push(r) })
      const good = j.rows.filter(r => !j.pooled.dropped.includes(r)).map(r => ({ d: -(Date.now() - r.at) / DAY, v: r.can })).sort((a, b) => a.d - b.d), recent = j.trend.kind === 'jump' ? good.filter(p => p.d >= -j.trend.days - .5) : good, fc = recent.length >= 6 && recent.at(-1).d - recent[0].d >= 4 ? forecast(recent) : null
      const facts = [['The AI’s call', callText(j)], ['Eight weeks', cap(MOVE[j.trend.kind](j.trend))], fc && ['In two weeks', `${Math.round(fc.next.lo)}–${Math.round(fc.next.hi)} ppm likely`], j.pooled.fake && ['Planted readings', `${j.pooled.fake} ignored: near-identical, in one burst`], ['Tap level', cap(`${tapText(j.tap)} ppm`)], s.price && ['Price', `₹${s.price} a can, ₹${(s.price / 20).toFixed(2)} a litre`], ['Licence', s.licence ? (s.licence[0] === '2' ? s.licence + ' (a registration, not a full licence)' : s.licence) : 'Not known']].filter(Boolean)
      const batches = [...groups].slice(0, 4).map(([k, r]) => el('tr', [el('th', k), el('td', [...r].map(q => q.can).sort((a, b) => a - b)[r.length >> 1] + ' ppm'), el('td', r.length + (r.length > 1 ? ' readings' : ' reading')), el('td', ago(Math.max(...r.map(q => q.at))))]))
      d.append(el('div', [
        j.rows.length ? box : el('p', 'No readings yet. Buy, dip and add the first.', 'note'),
        el('div', [el('dl', facts.flatMap(([a, b]) => [el('dt', a), el('dd', b)])), el('div', [batches.length > 0 && el('h3', 'Latest batches'), batches.length > 0 && el('div', [el('table', batches)], 'scroll'), bad.length > 0 && el('h3', 'Problems buyers reported'), bad.length > 0 && el('ul', bad.map(r => el('li', `${r.what} (${ago(r.at)})`)))])], 'two'),
        el('div', [el('button', 'Check this supplier', '', { onclick: () => checkSupplier(s) }), el('button', 'Show the shopkeeper', 'alt', { onclick: () => shopCard(s.id, s.batch) }), el('button', 'Write a complaint', 'alt', { onclick: () => complaint(s.id, s.name, s.batch, { licence: s.licence }) })], 'row')], 'body'))
      if (j.rows.length) trendChart(box, { rows: j.rows, tap: j.tap, dropped: j.pooled.dropped, fc })
    }
    d.addEventListener('toggle', () => { if (d.open) { S.openShop = s.id; fill() } else if (S.openShop === s.id) S.openShop = null }); return d
  }))
  if (!list.length) $('s-list').append(el('p', here.length ? 'None match this filter.' : `No readings in ${city().name} yet. Check a can, dip it, and yours will be the first here.`, 'note'))
  const o = S.openShop && $('shop-' + S.openShop); if (o && S.scrollShop !== S.openShop) { S.scrollShop = S.openShop; setTimeout(() => o.scrollIntoView({ block: 'start' }), 80) }
}
const cap = t => t[0].toUpperCase() + t.slice(1)
for (const k of ['s-show', 's-sort']) $(k).onchange = draw
draw(); onChange(draw)
