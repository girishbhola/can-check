// Draws one of the verdict networks while it works. Every dot and line is a real number from the model.
import { layers } from './nn.js'
import { calm } from './motion.js'
export function brain(cv, model, get) {
  const g = cv.getContext('2d'), net = model.nets[0]; let on = false, W = 0, H = 0, k = 1, cols = [], lines = [], old = [], t0 = 0
  function fit() { const r = cv.getBoundingClientRect(); if (!r.width) return; k = Math.min(2, devicePixelRatio || 1); W = cv.width = r.width * k; H = cv.height = r.height * k; think() }
  function think() {
    if (!W) return
    const L = layers(net, get()), px = 26 * k; old = cols; t0 = performance.now()
    cols = L.map((a, l) => { const m = Math.max(...a.map(Math.abs), 1e-6), out = l === L.length - 1; return a.map((v, j) => ({ x: px + (W - px * 2 - (W > 600 * k ? 70 : 58) * k) * l / (L.length - 1), y: H * (out ? .22 + j * .28 : (j + .5) / a.length), v: out ? v : Math.abs(v) / m, out })) })
    lines = []; for (let l = 0; l < L.length - 1; l++) { const all = []; L[l].forEach((x, i) => { if (x) net.W[l][i].forEach((w, j) => { if (l === L.length - 2 || L[l + 1][j]) all.push([Math.abs(x * w), Math.sign(x * w), l, i, j]) }) }); all.sort((a, b) => b[0] - a[0]); const top = all[0]?.[0] || 1; lines.push(...all.slice(0, 70).map(a => [a[0] / top, ...a.slice(1)])) }
    if (calm && on) paint(0)
  }
  function paint(t) {
    g.clearRect(0, 0, W, H); const mix = calm ? 1 : Math.min(1, (performance.now() - t0) / 450)
    for (const [s, sign, l, i, j] of lines) { const a = cols[l][i], b = cols[l + 1][j]; g.strokeStyle = sign > 0 ? '#53b4ff' : '#ff8b5e'; g.globalAlpha = (.07 + s * .5) * mix; g.lineWidth = (.6 + s * 2) * k; g.beginPath(); g.moveTo(a.x, a.y); const m = (a.x + b.x) / 2; g.bezierCurveTo(m, a.y, m, b.y, b.x, b.y); g.stroke()
      if (!calm && s > .22) { const u = (t / 1500 + i * .13 + j * .07 - l * .33) % 1, q = u < 0 ? u + 1 : u, o = 1 - q, x = o ** 3 * a.x + 3 * o * o * q * m + 3 * o * q * q * m + q ** 3 * b.x, y = o ** 3 * a.y + 3 * o * o * q * a.y + 3 * o * q * q * b.y + q ** 3 * b.y; g.globalAlpha = Math.sin(q * Math.PI) * mix; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, (1 + s * 1.6) * k, 0, 7); g.fill() } }
    cols.forEach((c, l) => c.forEach((n, j) => { const v = (old[l]?.[j]?.v ?? 0) + (n.v - (old[l]?.[j]?.v ?? 0)) * mix; g.globalAlpha = n.out ? 1 : .2 + v * .8; g.fillStyle = n.out ? ['#29b67e', '#ff6b5c', '#ffc233'][j] : v > .02 ? '#cfe8ff' : '#38507a'; g.beginPath(); g.arc(n.x, n.y, n.out ? (6 + v * 13) * k : (1.6 + v * 3.6) * k, 0, 7); g.fill(); if (n.out) { g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `600 ${15 * k}px "Can Inter",system-ui,sans-serif`; g.fillText(['RO', 'Tap', 'Mixed'][j], n.x + 25 * k, n.y - 9 * k); g.fillText(Math.round(v * 100) + '%', n.x + 25 * k, n.y + 10 * k) } })); g.globalAlpha = 1
  }
  function loop(t) { if (!on) return; paint(t); if (!calm) requestAnimationFrame(loop) }
  new IntersectionObserver(e => { const was = on; on = e[0].isIntersecting; if (on && !was) { fit(); requestAnimationFrame(loop) } }).observe(cv)
  new ResizeObserver(() => { if (on) { fit(); if (calm) paint(0) } }).observe(cv)
  return think
}
