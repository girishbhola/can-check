// Every brand on record, A to Z, from data/brands.json. A row is just the name; opening it shows the maker, the kind of water and where it was found.
import { $, el, directory, offers, rupees, byName } from '../core.js'
import { swap, count, rise } from './motion.js'
const link = k => el('a', directory.sources[k][0], '', { href: directory.sources[k][1], target: '_blank', rel: 'noopener' }), CHECK = ['can', 'bottle', 'local', 'lic']
export function brandDirectory(check) {
  const G = directory.groups, box = $('dir-list'), rail = $('dir-rail'), kind = $('dir-kind'), place = $('dir-city')
  const all = G.flatMap(g => g.items.map(x => ({ ...x, g }))).sort(byName), first = x => /[a-z]/i.test(x.name[0]) ? x.name[0].toUpperCase() : '#'
  $('dir-n').textContent = all.length; $('dir-n').parentElement.addEventListener('seen', () => count($('dir-n'), all.length))
  kind.append(new Option('Every kind', ''), ...G.map(g => new Option(`${g.name} (${g.items.length})`, g.id))); place.append(new Option('Every place', ''), ...[...new Set(all.map(x => x.place).filter(Boolean))].sort(byName).map(x => new Option(x)))
  // the details are built the first time a row is opened, so 497 rows stay light
  const facts = x => { const o = x.g.id === 'can' ? offers(x.name) : [], row = (k, v) => v && [el('dt', k), el('dd', v)]; return el('div', [el('dl', [row('Maker', x.maker), row('Sold in', x.place), row('Kind', x.g.name), row('RO?', x.g.ro), row('Price', o.length > 0 && rupees(o) + ' a jar'), row('Note', x.note), row('Found at', [link(x.src)])].filter(Boolean).flat()), CHECK.includes(x.g.id) && el('button', 'Check this brand', 'small', { type: 'button', onclick: () => check(x.name) })], 'dfacts') }
  const rowOf = x => { const d = el('details', [el('summary', [el('span', x.name), /suspended/.test(x.note) && el('em', 'Licence suspended')])]); d.name = 'brand'; d.addEventListener('toggle', () => { if (d.open && !d.children[1]) d.append(facts(x)) }); return el('li', [d]) }
  for (const x of all) x.row = rowOf(x)
  let secs = []
  function draw() {
    const q = $('dir-q').value.trim().toLowerCase(), g = G.find(g => g.id === kind.value), hits = all.filter(x => (!g || x.g === g) && (!place.value || x.place === place.value) && (!q || `${x.name} ${x.maker || ''} ${x.place || ''}`.toLowerCase().includes(q))), by = new Map()
    for (const x of hits) { const l = first(x); by.has(l) ? by.get(l).push(x) : by.set(l, [x]); x.row.firstChild.open = false }
    secs = [...by].map(([l, xs]) => { const s = el('section', [el('h3', l), el('ul', xs.map(x => x.row))]); s.dataset.l = l; return s }); box.replaceChildren(...secs); box.scrollTop = 0
    rail.replaceChildren(...secs.map(s => el('button', s.dataset.l, '', { type: 'button', ariaLabel: `Go to ${s.dataset.l}`, onclick: () => go(s) }))); rail.hidden = secs.length < 4; $('dir-box').hidden = !hits.length; mark()
    $('dir-about').hidden = !g; if (g) $('dir-about').replaceChildren(el('b', g.ro + '. '), g.about + ' ', link(g.src))
    $('dir-say').textContent = !hits.length ? 'Not on this list. That doesn’t mean it’s fake: most cans come from small local plants. Look up the licence number on its label.' : hits.length < all.length ? `${hits.length} found` : ''
  }
  const go = s => { box.scrollTop = s.offsetTop; mark() }
  let on = null; const mark = () => { const y = box.scrollTop + 8, end = box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2, i = end ? Math.max(secs.findLastIndex(s => s.offsetTop <= y), rail.contains(on) && [...rail.children].indexOf(on)) : Math.max(0, secs.findLastIndex(s => s.offsetTop <= y)); const b = rail.children[i]; if (b !== on) { on?.removeAttribute('aria-current'); b?.setAttribute('aria-current', 'true'); on = b } }
  let due = 0; box.addEventListener('scroll', () => { due ||= requestAnimationFrame(() => { due = 0; mark() }) }, { passive: true })
  // slide a finger along the letters to run through the list
  const slide = e => { const y = e.clientY - rail.getBoundingClientRect().top + rail.offsetTop, i = Math.max(0, [...rail.children].findLastIndex(b => b.offsetTop <= y)), b = rail.children[i]; if (b && b !== on) { go(secs[i]); on?.removeAttribute('aria-current'); b.setAttribute('aria-current', 'true'); on = b } }
  rail.addEventListener('pointerdown', e => { rail.setPointerCapture(e.pointerId); slide(e) }); rail.addEventListener('pointermove', e => { if (rail.hasPointerCapture(e.pointerId)) slide(e) })
  $('dir-q').oninput = draw; kind.onchange = place.onchange = () => swap(draw); draw(); rise()
}
