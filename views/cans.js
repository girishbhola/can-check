import { $, el, ago, store, changed, onChange, tapLevel, S } from '../core.js'
import { trendChart } from '../lib/draw.js'
export function draw() {
  const m = store.mine().sort((a, b) => b.at - a.at); $('v-cans').hidden = !m.length
  if (!m.length) return
  $('m-list').replaceChildren(...m.map(r => el('tr', [el('th', r.name), el('td', r.batch || 'no batch'), el('td', r.can + ' ppm'), el('td', ago(r.at))])))
  trendChart($('m-chart'), { rows: m, tap: tapLevel() })
}
$('m-copy').onclick = async () => {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"` }
  const t = ['date,supplier,batch,can_ppm,tap_ppm,city', ...store.mine().map(r => [new Date(r.at).toLocaleDateString('en-CA'), r.name, r.batch, r.can, r.tap, r.city].map(q).join(','))].join('\n')
  try { await navigator.clipboard.writeText(t); $('m-say').textContent = 'Copied. Paste it into a sheet.' } catch { $('m-say').textContent = 'Copying isn’t allowed here.' }
}
let sure = 0; $('wipe').onclick = () => { if (Date.now() - sure > 4000) { sure = Date.now(); $('wipe').textContent = 'Tap again to delete'; setTimeout(() => $('wipe').textContent = 'Delete all', 4000); return } store.wipe(); changed() }
draw(); onChange(draw); addEventListener('hashchange', draw)
