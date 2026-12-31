// A can for each brand, drawn from its published numbers: one orange dot for about every 4 mg/L of dissolved salts.
// It isn't the brand's own packaging. A logo shows only if you add the file yourself in config.js.
import { svg } from '../core.js'
import { BRAND_LOGOS } from '../config.js'
const BODY = 'M46 22h28v7c2 9 9 11 20 16 13 6 18 13 18 26v68q0 13-13 13H21q-13 0-13-13V71c0-13 5-20 18-26 11-5 18-7 20-16z'
let n = 0
export function brandCan(b, tds, big = false) {
  const k = 'bc' + n++, count = tds ? Math.round(tds / 4) : 0
  const salts = Array.from({ length: count }, (_, i) => { const x = 18 + (i * 37.7 + 11) % 84, y = 66 + (i * 23.3 + 7) % 78; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.1" style="--d:${(-(i * .47) % 5).toFixed(2)}s"/>` }).join('')
  const node = svg(`<svg class="bcan" viewBox="0 0 120 160" aria-hidden="true"><defs><clipPath id="${k}"><path d="${BODY}"/></clipPath><linearGradient id="${k}w" x1="0" x2="1"><stop offset="0" stop-color="#1c74bd"/><stop offset=".3" stop-color="#7cc6f5"/><stop offset="1" stop-color="#1f6fb2"/></linearGradient></defs>
  <ellipse cx="60" cy="153" rx="50" ry="5" fill="#2a5c8c" opacity=".22"/><path d="${BODY}" fill="#bfe3fa"/>
  <g clip-path="url(#${k})"><g class="fill"><path class="slosh" d="M-60 58q15-5 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0v110h-240z" fill="url(#${k}w)"/><g class="salts" fill="#ffb340">${salts}</g><g class="bub" fill="#fff"><circle cx="34" cy="148" r="2.4"/><circle cx="72" cy="148" r="3.2"/><circle cx="92" cy="148" r="2"/></g></g>
  <path d="M8 72q52 6 104 0M8 128q52 6 104 0" fill="none" stroke="#fff" stroke-width="1.6" opacity=".6"/><path d="M19 62q-4 5-4 14v58" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/></g>
  <rect x="41" y="5" width="38" height="18" rx="5" fill="#0a63f0"/><path d="M48 9v10M54 9v10M60 9v10M66 9v10M72 9v10" stroke="#fff" stroke-width="1.4" opacity=".4"/></svg>`)
  const box = document.createElement('span'); box.className = 'bbox' + (big ? ' big' : ''); box.append(node)
  const src = BRAND_LOGOS?.[b.id]; if (src) { const i = new Image(); i.src = src; i.alt = b.name + ' logo'; i.className = 'blogo'; i.onerror = () => i.remove(); box.append(i) }
  return box
}
