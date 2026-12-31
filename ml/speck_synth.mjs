// Draws short clips of lit water (floating bits, rising bubbles, camera noise, shaking hands), runs the real tracker on them and labels each track by what it really was.
import fs from 'fs'
import { tracker, feats, setNet } from '../lib/specks.js'
const [, , out, clips, seed, netFile] = process.argv; let s = +seed || 1; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, U = (a, b) => a + (b - a) * R(), G = () => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.2832 * R())
if (netFile) setNet(JSON.parse(fs.readFileSync(netFile)))
const X = [], Y = [], scenes = []
for (let c = 0; c < +clips; c++) {
  const W = 160, H = [120, 213, 284][R() * 3 | 0], fps = U(12, 30), noise = U(.6, 4), base = U(6, 55), grad = U(-25, 25), secs = 4, wob = R() < .5 ? 0 : U(.0002, .0022), nb = R() < .45 ? 0 : 1 + R() * 14 | 0, nr = R() < .5 ? 0 : 1 + R() * 14 | 0, sw = U(0, .12), ph = [U(0, 6), U(0, 6), U(.8, 3), U(.8, 3)], ar = W / H
  const flow = (x, y, t) => [sw * Math.sin(ph[2] * y * 3 + ph[0] + t * .4), sw * Math.cos(ph[3] * x * 3 + ph[1] + t * .3)]
  const P = []; for (let i = 0; i < nb; i++) P.push({ k: 0, x: U(0, ar), y: U(0, 1), r: Math.exp(U(Math.log(.0035), Math.log(.016))), v: Math.exp(U(Math.log(.002), Math.log(.11))), w: U(18, 150), fl: U(0, .5), fp: U(0, 6) }); for (let i = 0; i < nr; i++) P.push({ k: 1, x: U(0, ar), y: U(.2, 1.3), r: Math.exp(U(Math.log(.0035), Math.log(.02))), v: -U(.1, 1.3), w: U(25, 170), wa: U(0, .012), wf: U(8, 25), fp: U(0, 6), fl: U(0, .2) })
  const glint = Array.from({ length: R() * 6 | 0 }, () => ({ x: U(0, ar), y: U(0, 1), w: U(30, 180), r: U(.004, .02) })), fix = Float32Array.from({ length: W * H }, () => G() * noise * .7), tr = tracker(W, H), g = new Float32Array(W * H), seen = new Map(); let jx = 0, jy = 0, t = 0
  for (let f = 0; f < fps * secs; f++) {
    const dt = 1 / fps * U(.85, 1.15); t += dt; jx = jx * .9 + G() * wob; jy = jy * .9 + G() * wob
    for (let i = 0; i < g.length; i++) g[i] = base + grad * ((i / W | 0) / H - .5) + fix[i] + G() * noise
    const dot = (x, y, r, w) => { const cx = (x + jx) * H, cy = (y + jy) * H, q = Math.max(.55, r * H), L = Math.ceil(q * 2.6); for (let v = Math.max(0, cy - L | 0); v <= Math.min(H - 1, cy + L); v++) for (let u = Math.max(0, cx - L | 0); u <= Math.min(W - 1, cx + L); u++) g[v * W + u] += w * Math.exp(-((u - cx) ** 2 + (v - cy) ** 2) / (2 * q * q)) }
    for (const p of P) { const [fx, fy] = flow(p.x, p.y, t); p.x += (fx + (p.k ? 0 : 0)) * dt; p.y += (fy + p.v) * dt; if (p.k && p.y < -.05) { p.y = 1.05; p.x = U(0, ar) } p.px = p.x + (p.k ? p.wa * Math.sin(p.wf * t + p.fp) : 0); dot(p.px, p.y, p.r, p.w * (1 + p.fl * Math.sin(9 * t + p.fp))) } for (const q of glint) dot(q.x, q.y, q.r, q.w * U(.85, 1.15))
    for (let i = 0; i < g.length; i++) g[i] = Math.max(0, Math.min(255, Math.round(g[i])))
    const r = tr.step(g, dt)
    for (const k of r.tracks) { let e = seen.get(k.id); if (!e) seen.set(k.id, e = { v: [0, 0, 0], k: null, n: 0 }); if (k.hit) { let b = null, m = .03; for (const p of P) { const d = Math.hypot(p.px + jx - k.x, p.y + jy - k.y); if (d < m) { m = d; b = p } } e.v[b ? b.k : 2]++; e.who = b; e.kind = k.kind; e.n = k.path.length; if (!netFile && k.path.length >= 10 && R() < .06) { const l = e.v.indexOf(Math.max(...e.v)); if (e.v[l] > .75 * (e.v[0] + e.v[1] + e.v[2])) { X.push(feats(k).map(v => +v.toFixed(4))); Y.push(l) } } if (netFile && k.kind) { e.f = e.f || {}; e.f[k.kind] = (e.f[k.kind] || 0) + 1 } } }
  }
  if (netFile) { const got = { bit: 0, bubble: 0 }; for (const e of seen.values()) for (const k of ['bit', 'bubble']) if ((e.f?.[k] || 0) >= 8) got[k]++; scenes.push([nb, nr, got.bit, got.bubble]) }
}
fs.writeFileSync(out, JSON.stringify(netFile ? scenes : { X, Y })); console.log(netFile ? scenes.length + ' clips' : [0, 1, 2].map(k => Y.filter(y => y === k).length))
