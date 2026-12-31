// Pictures drawn from data: the TDS pen in a glass, the supplier trend chart, and the map of the AI's decisions.
import { svg, DAY } from '../core.js'
import { odds } from './nn.js'
import { callOf } from './check.js'
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' }
const P = { a: 'M3 1h10l-2 3H5z', b: 'M14 2v11l-3-2V5z', c: 'M14 15v11l-3-3v-6z', d: 'M3 27h10l-2-3H5z', e: 'M2 15v11l3-3v-6z', f: 'M2 2v11l3-2V5z', g: 'M4 14l2-1.5h4l2 1.5-2 1.5H6z' }
export const lcd = (s, x, y, k = 1) => [...String(s).padStart(4)].map((c, i) => Object.entries(P).map(([n, d]) => `<path d="${d}" transform="translate(${x + i * 17 * k} ${y}) scale(${k})" fill="#1d241b" opacity="${(SEG[c] || '').includes(n) ? 1 : .07}"/>`).join('')).join('')
// A TDS pen standing in a glass; the screen shows the number typed or read.
export function pen(id, water) {
  return svg(`<svg viewBox="0 0 170 250" role="img" aria-label="TDS pen in a glass of water"><defs>
  <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".16" stop-color="#fff" stop-opacity=".12"/><stop offset=".8" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></linearGradient>
  <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${water[0]}"/><stop offset="1" stop-color="${water[1]}"/></linearGradient>
  <linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="#c9d0d6"/><stop offset=".3" stop-color="#fff"/><stop offset="1" stop-color="#aab4bd"/></linearGradient></defs>
  <ellipse cx="85" cy="238" rx="62" ry="8" fill="#000" opacity=".16"/>
  <path d="M30 124h110l-9 104q-1 8-9 8H48q-8 0-9-8z" fill="#cfe9fb" opacity=".45"/>
  <path d="M34 160h102l-6 66q-1 7-8 7H48q-7 0-8-7z" fill="url(#${id}w)"/>
  <rect x="80" y="118" width="4" height="84" rx="2" fill="#9aa5ad"/><rect x="87" y="118" width="4" height="84" rx="2" fill="#9aa5ad"/>
  <rect x="66" y="112" width="38" height="26" rx="5" fill="#39434c"/>
  <rect x="42" y="4" width="86" height="114" rx="20" fill="url(#${id}b)" stroke="#8d99a3"/>
  <rect x="49" y="20" width="72" height="42" rx="5" fill="#4a5551"/><rect x="52" y="23" width="66" height="36" rx="3" fill="#b3c0a6"/><g class="lcd">${lcd('', 53, 28, .92)}</g>
  <text x="85" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="#4a5560">ppm TDS</text>
  <rect x="58" y="90" width="22" height="13" rx="6.5" fill="#1f63c9"/><rect x="90" y="90" width="22" height="13" rx="6.5" fill="#c9372c"/>
  <ellipse cx="85" cy="160" rx="51" ry="7" fill="#fff" opacity=".45"/>
  <path d="M30 124h110l-9 104q-1 8-9 8H48q-8 0-9-8z" fill="url(#${id}g)"/><ellipse cx="85" cy="124" rx="55" ry="7" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/></svg>`)
}
export const setPen = (node, v) => { node.querySelector('.lcd').innerHTML = lcd(/^\d{1,4}$/.test(v) ? v : '', 53, 28, .92) }

// Eight weeks of buyers' readings against the tap level.
export function trendChart(box, { rows, tap, dropped = [], fc = null }) {
  const draw = () => {
    const W = Math.max(280, box.clientWidth), H = 210, L = 40, R = 12, T = 14, B = 28, span = 56, ahead = fc ? 14 : 0, top = Math.max(tap.hi * 1.12, ...rows.map(r => r.can * 1.08), ...(fc ? fc.line.map(p => Math.min(p.hi, tap.hi * 1.3)) : []))
    const dx = d => L + (Math.max(-span, d) + span) / (span + ahead) * (W - L - R), x = r => dx(-(Date.now() - r.at) / DAY), y = v => H - B - v / top * (H - T - B), step = top > 600 ? 200 : 100
    let g = ''; for (let v = 0; v <= top; v += step) g += `<path d="M${L} ${y(v)}H${W - R}" stroke="currentColor" opacity=".14"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${v}</text>`
    const a = Math.min(H - B, y(tap.lo === tap.hi ? tap.lo * .95 : tap.lo)), b = Math.max(T, y(tap.lo === tap.hi ? tap.hi * 1.05 : tap.hi))
    const dots = rows.map(r => `<circle cx="${x(r)}" cy="${y(r.can)}" r="5" class="${dropped.includes(r) ? 'odd' : 'dot'}"/>`).join('')
    const cone = fc ? `<path class="cone" d="M${fc.line.map(p => dx(p.d) + ' ' + Math.max(T, y(p.hi))).join('L')}L${[...fc.line].reverse().map(p => dx(p.d) + ' ' + y(p.lo)).join('L')}Z"/><path class="mid" d="M${fc.line.map(p => dx(p.d) + ' ' + Math.max(T, y(p.mid))).join('L')}"/><path d="M${dx(0)} ${T}V${H - B}" stroke="currentColor" stroke-dasharray="3 4" opacity=".5"/>` : ''
    box.replaceChildren(svg(`<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${rows.length} readings over eight weeks, tap level about ${Math.round((tap.lo + tap.hi) / 2)} ppm">${g}<rect x="${L}" y="${b}" width="${W - L - R}" height="${a - b}" class="band"/><text x="${L + 6}" y="${b - 5 < 12 ? a + 14 : b - 5}">${tap.text}</text>${cone}${dots}<text x="${L}" y="${H - 8}">8 weeks ago</text><text x="${dx(0)}" y="${H - 8}" text-anchor="end">today</text>${ahead ? `<text x="${W - R}" y="${H - 8}" text-anchor="end">+2 wks</text>` : ''}</svg>`))
  }
  draw(); const ro = new ResizeObserver(() => { if (box.isConnected) draw(); else ro.disconnect() }); ro.observe(box)
}

// Every combination of can and tap reading, coloured by what the network would say.
export const MAP = { lo: 5, hi: 1200 }
const at = f => MAP.lo * (MAP.hi / MAP.lo) ** f, inv = v => Math.log(Math.max(MAP.lo, Math.min(MAP.hi, v)) / MAP.lo) / Math.log(MAP.hi / MAP.lo)
// It starts when it comes into view and sharpens in four passes, a few milliseconds at a time, so scrolling never waits for it.
export function decisionMap(canvas, model) {
  const N = 96, g = canvas.getContext('2d'), z = canvas.width / N, col = { ro: '#0a7a50', tap: '#c3271c', mix: '#e28416', mid: '#f5b915' }, todo = []; g.fillStyle = col.mid; g.fillRect(0, 0, canvas.width, canvas.height)
  for (const s of [8, 4, 2, 1]) for (let j = 0; j < N; j += s) for (let i = 0; i < N; i += s) if (s === 8 || i % (s * 2) || j % (s * 2)) todo.push([i, j, s])
  let n = 0; const work = () => { const t0 = performance.now(); while (n < todo.length && performance.now() - t0 < 7) { const [i, j, s] = todo[n++], t = at((N - 1 - j) / (N - 1)), e = { can: at(i / (N - 1)), lo: t, hi: t }; g.fillStyle = col[callOf(model, odds(model, e), e)?.call || 'mid']; g.fillRect(Math.floor(i * z), Math.floor(j * z), Math.ceil(s * z) + 1, Math.ceil(s * z) + 1) } if (n < todo.length) requestAnimationFrame(work) }
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); work() } }, { rootMargin: '200px' }).observe(canvas)
}
export const mapPos = (can, tap) => ({ x: inv(can), y: 1 - inv(tap) }), mapVal = (x, y) => ({ can: Math.round(at(x)), tap: Math.round(at(1 - y)) })
