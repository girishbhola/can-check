// Draws the news: a row of cards on the first tab and the full list in the guide.
import { $, el, svg } from '../core.js'
import { TAGS, load, live, tidy } from '../lib/news.js'
import { calm, rise, swap } from '../lib/motion.js'
const ART = {
  raid: '<circle cx="24" cy="24" r="17"/><path class="n-scan" d="M24 24V9"/><path d="M36 36l8 8"/>',
  brand: '<path d="M18 5h12v5c1 5 10 5 10 13v14a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5V23c0-8 9-8 10-13z"/><path class="n-lap" d="M9 27q8-4 15 0t15 0"/>',
  rule: '<path d="M11 5h19l8 8v30H11z"/><path class="n-line" d="M17 20h14M17 27h14M17 34h9"/>',
  tap: '<path d="M6 16h22a9 9 0 0 1 9 9v2h-9v-3H6zM18 16V8M12 8h12"/><path class="n-drop" d="M32 32c3 4 4 5 4 7a4 4 0 0 1-8 0c0-2 1-3 4-7z"/>',
  test: '<path d="M18 5h12M20 5v13L9 37a4 4 0 0 0 4 6h22a4 4 0 0 0 4-6L28 18V5"/><path class="n-lap" d="M14 32q5-3 10 0t10 0"/>'
}
const art = t => svg(`<svg class="nart" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[t] || ART.raid}</svg>`)
const fmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }), day = d => fmt.format(new Date(d + 'T12:00:00+05:30')), out = (u, t) => el('a', t, '', { href: u, target: '_blank', rel: 'noopener' })
const card = (n, i) => { const c = el('li', [el('div', [art(n.tag), el('span', TAGS[n.tag] || 'News', 'ntag')], 'ntop'), el('span', `${n.label || day(n.date)}, ${n.place}`, 'note'), el('b', n.title), el('p', n.text), out(n.url, n.source)], 'k-' + n.tag); c.style.setProperty('--i', Math.min(i, 8)); return c }
let D = null, on = 'all', more = false, extra = []
function stamp() {
  const t = new Date(D.updated), h = (Date.now() - t) / 36e5, off = !navigator.onLine
  for (const s of document.querySelectorAll('#today-sec .nstamp, #newsec .nstamp')) { s.classList.toggle('old', off || h > 60); s.lastChild.textContent = off ? 'You’re offline. Showing saved news.' : h < 1 ? 'Updated within the hour' : h < 24 ? `Updated ${Math.floor(h)} hour${h < 2 ? '' : 's'} ago` : `Last updated ${day(new Date(+t + 198e5).toISOString().slice(0, 10))}` }
}
function draw() {
  if (!D) return
  const all = [...D.items].sort((a, b) => a.date < b.date ? 1 : -1), hit = on === 'all' ? all : all.filter(n => n.tag === on), show = more ? hit : hit.slice(0, 6)
  $('today').replaceChildren(...all.slice(0, 8).map(card)); $('news').replaceChildren(...show.map(card)); $('news-more').hidden = more || hit.length <= 6; $('news-more').textContent = `Show ${hit.length - 6} older`
  for (const b of $('news-tags').children) b.setAttribute('aria-pressed', b.value === on)
  const wire = tidy([...extra, ...(D.auto || [])], 10); $('wire').hidden = !wire.length; $('wire-list').replaceChildren(...wire.map(a => el('li', [out(a.url, a.title), el('span', `${a.source}, ${day(a.date)}`, 'note')])))
  stamp(); rise()
}
async function refresh() { try { const d = await load(); if (!D || d.updated !== D.updated || d.auto_updated !== D.auto_updated) { D = d; draw() } else stamp() } catch { if (D) stamp(); else $('today-sec').hidden = true } }
$('news-tags').append(...[['all', 'All'], ...Object.entries(TAGS)].map(([k, t]) => el('button', t, 'chip', { type: 'button', value: k, onclick: () => { on = k; more = false; swap(draw) } })))
$('news-more').onclick = () => { more = true; draw() }
const step = d => { const n = $('today'), w = n.firstElementChild.getBoundingClientRect().width + 14; n.scrollBy({ left: d * w, behavior: calm ? 'auto' : 'smooth' }) }; $('today-l').onclick = () => step(-1); $('today-r').onclick = () => step(1)
let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 18e5) { last = Date.now(); refresh() } }); setInterval(() => { if (!document.hidden) refresh() }, 36e5)
addEventListener('online', () => { document.documentElement.classList.remove('offline'); refresh() }); addEventListener('offline', () => { document.documentElement.classList.add('offline'); if (D) stamp() }); document.documentElement.classList.toggle('offline', !navigator.onLine)
await refresh(); rise()
live().then(c => { if (c?.list.length) { extra = c.list; draw() } })
