// The reasoning around the verdict: why it leaned one way, which test to do next, and where a supplier is heading.
import { odds, present } from './nn.js'

// Exact Shapley values: how far each piece of evidence moved the answer towards RO (+) or tap (-), averaged over every order of adding it.
export function reasons(model, e) {
  const k = present(e), n = k.length, val = new Map(), f = m => { if (!val.has(m)) { const o = odds(model, e, k.filter((_, i) => m >> i & 1)); val.set(m, o.ro - o.tap) } return val.get(m) }, fact = i => i < 2 ? 1 : i * fact(i - 1)
  return k.map((name, i) => { let s = 0; for (let m = 0; m < 1 << n; m++) if (!(m >> i & 1)) { let c = 0; for (let j = 0; j < n; j++) c += m >> j & 1; s += fact(c) * fact(n - c - 1) / fact(n) * (f(m | 1 << i) - f(m)) } return { name, push: s } }).sort((a, b) => Math.abs(b.push) - Math.abs(a.push))
}

// The same virtual cans the networks were trained on (ml/train_verdict.py), drawn for this shopper's tap level.
const STRIP = [0, 25, 50, 120, 250, 425]
export function virtualCans(lo, hi, n = 9000, seed = 7) {
  let s = seed; const u = (a = 0, b = 1) => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return a + (b - a) * ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const g = (m, d) => m + d * Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(6.283185 * u()), strip = h => { let b = 0; STRIP.forEach((v, i) => { if (Math.abs(Math.log1p(h) - Math.log1p(v)) < Math.abs(Math.log1p(h) - Math.log1p(STRIP[b]))) b = i }); const r = u(); return Math.max(0, Math.min(5, b + (r < .07 ? -1 : r > .93 ? 1 : 0))) }
  const mid = Math.sqrt(lo * hi), w = Math.log(hi / lo)
  return Array.from({ length: n }, () => {
    const tap = mid * Math.exp(w ? g(0, w / 2.56) : g(0, .05)), bore = u() < .5, feed = tap * Math.exp(g(0, .3)) * (bore && u() < .3 ? u(1.5, 3) : 1), rej = 1 - Math.exp(u(Math.log(.01), Math.log(.15))), r = u(), y = r < .45 ? 0 : r < .85 ? 1 : 2, b = u(.2, .7), mins = u() < .9 ? Math.exp(g(3.4, .6)) : 0
    const keep = y === 0 ? 1 - rej : y === 1 ? u(.9, 1.03) : b + (1 - b) * (1 - rej); let can = feed * keep + (y === 0 ? mins : 0); can = Math.max(0, can * (1 + g(0, .03)) + g(0, 2))
    const box = (v, a, b) => Math.min(b, Math.max(a, v)), hf = box(Math.exp(g(Math.log(.42), .4)), .1, .95), th = tap * hf, ch = y === 0 ? (can + 5) * box(Math.exp(g(Math.log(.6), .75)), .1, 3) : feed * keep * box(hf * Math.exp(g(0, .2)), .1, .95)
    const tc = u() < .65 ? u() < .4 ? 1 : 2 : 0, src = !bore && u() < .75, cl = y === 1 ? src && u() < .5 : y === 2 ? src && u() < .35 : u() < .06, q = Math.log1p(th) - Math.log1p(ch) + g(0, .5)
    return { y, tap, can, tc, cc: cl ? u() < .6 ? 1 : 2 : 0, th: strip(th), ch: strip(ch), drop: Math.min(5, Math.max(.005, (can + 2) / (tap + 2))) ** .8 * Math.exp(g(0, .35)), foam: q > .8 ? 1 : q < -.5 ? -1 : 0 }
  })
}
const doubt = p => { const t = p[0] + p[1] + p[2]; return t ? p.reduce((h, v) => v ? h - v / t * Math.log2(v / t) : h, 0) : 0 }
// Bayesian experimental design: weigh the virtual cans by how well they fit what is known, then see which unknown result would cut the doubt most.
export function nextTest(e) {
  const have = present(e), P = virtualCans(e.lo, e.hi), near = (d, s) => Math.exp(-.5 * (d / s) ** 2)
  const w = P.map(p => (have.includes('can') ? near(Math.log((p.can + 5) / (e.can + 5)), .12) : 1) * (have.includes('cl') ? (p.cc === e.cc ? 1 : .05) * (p.tc === e.tc ? 1 : .2) : 1) * (have.includes('hd') ? near(p.ch - e.ch, .5) * near(p.th - e.th, .7) : 1) * (have.includes('drop') ? near(Math.log(p.drop / Math.max(.005, e.drop)), .3) : 1) * (have.includes('foam') ? (p.foam === e.foam ? 1 : .1) : 1))
  const all = [0, 0, 0]; P.forEach((p, i) => all[p.y] += w[i]); const T = all[0] + all[1] + all[2], now = doubt(all); if (!(T > 5) || now < .05) return []
  const out = { can: p => Math.round(Math.log(p.can + 5) * 4), cl: p => p.cc * 3 + p.tc, hd: p => p.ch * 6 + p.th, drop: p => Math.round(Math.log(p.drop) * 2), foam: p => p.foam }
  if (e.hi > e.lo) out.tap = p => Math.round(Math.log(p.tap) * 4)
  return Object.keys(out).filter(k => !have.includes(k)).map(k => { const bins = new Map(); P.forEach((p, i) => { const b = out[k](p); (bins.get(b) || bins.set(b, [0, 0, 0]).get(b))[p.y] += w[i] }); let h = 0; bins.forEach(b => h += (b[0] + b[1] + b[2]) / T * doubt(b)); return { test: k, cut: Math.max(0, 1 - h / now) } }).sort((a, b) => b.cut - a.cut)
}

// Gaussian process on log ppm: a smooth trend with honest uncertainty, carried two weeks ahead. Smoothness and noise are chosen by likelihood.
export function forecast(points, ahead = 14) { // points: [{d: day (<=0), v: ppm}]
  if (points.length < 6) return null
  const y0 = points.map(p => Math.log(p.v + 5)), m = y0.reduce((a, b) => a + b) / y0.length, y = y0.map(v => v - m), n = y.length, sv = Math.max(.04, y.reduce((a, b) => a + b * b, 0) / n)
  const chol = K => { const L = K.map(r => r.slice()); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = K[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(1e-9, s)) : s / L[j][j] } return L }
  const fwd = (L, b) => { const x = []; for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * x[k]; x[i] = s / L[i][i] } return x }, back = (L, b) => { const x = Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i] } return x }
  let best = null
  for (const l of [10, 20, 40, 80]) for (const nz of [.04, .08, .15, .3]) for (const sg of [sv, sv * 3]) { const L = chol(points.map((a, i) => points.map((b, j) => sg * Math.exp(-.5 * ((a.d - b.d) / l) ** 2) + (i === j ? nz * nz : 0)))), z = fwd(L, y); let s = 0; for (let i = 0; i < n; i++) s -= .5 * z[i] ** 2 + Math.log(L[i][i]); if (!best || s > best.s) best = { s, L, l, nz, sg, a: back(L, z) } }
  const at = d => { const k = points.map(p => best.sg * Math.exp(-.5 * ((d - p.d) / best.l) ** 2)), mu = k.reduce((t, v, i) => t + v * best.a[i], 0), q = fwd(best.L, k), sd = Math.sqrt(Math.max(0, best.sg - q.reduce((t, v) => t + v * v, 0)) + best.nz ** 2), f = z => Math.max(0, Math.exp(m + mu + z * sd) - 5); return { d, mid: f(0), lo: f(-1.645), hi: f(1.645) } }
  const from = points[0].d, line = []; for (let d = from; d <= ahead; d += 1) line.push(at(d)); return { line, next: at(ahead) }
}
