// Runs the two trained networks in plain JavaScript. No server, no ML library.
const softmax = a => { const m = Math.max(...a), e = a.map(v => Math.exp(v - m)), s = e.reduce((x, y) => x + y); return e.map(v => v / s) }
const floats = w => { const s = atob(w.b64), o = new Float32Array(s.length); for (let i = 0; i < s.length; i++) o[i] = (s.charCodeAt(i) << 24 >> 24) * w.scale; return o }

export function loadMeter(json) {
  const w = {}; for (const k in json.weights) w[k] = floats(json.weights[k])
  return { w, ch: json.channels, h: json.input[0], wd: json.input[1] }
}
function convPool(x, H, W, C, k, b, N) {
  const oH = H >> 1, oW = W >> 1, out = new Float32Array(oH * oW * N).fill(-Infinity), acc = new Float32Array(N)
  for (let y = 0; y < oH * 2; y++) for (let q = 0; q < oW * 2; q++) {
    acc.set(b)
    for (let dy = 0; dy < 3; dy++) { const yy = y + dy - 1; if (yy < 0 || yy >= H) continue
      for (let dx = 0; dx < 3; dx++) { const xx = q + dx - 1; if (xx < 0 || xx >= W) continue
        for (let c = 0; c < C; c++) { const v = x[(yy * W + xx) * C + c]; if (!v) continue
          const o = ((dy * 3 + dx) * C + c) * N; for (let n = 0; n < N; n++) acc[n] += v * k[o + n] } } }
    const p = ((y >> 1) * oW + (q >> 1)) * N
    for (let n = 0; n < N; n++) { const v = acc[n] > 0 ? acc[n] : 0; if (v > out[p + n]) out[p + n] = v }
  }
  return out
}
const dense = (x, k, b, relu) => { const N = b.length, o = Float32Array.from(b); for (let i = 0; i < x.length; i++) { const v = x[i]; if (v) for (let n = 0; n < N; n++) o[n] += v * k[i * N + n] } if (relu) for (let n = 0; n < N; n++) if (o[n] < 0) o[n] = 0; return o }

function digits(m, gray) {
  let s = 0, q = 0; for (const v of gray) s += v; s /= gray.length; for (const v of gray) q += (v - s) ** 2; q = Math.sqrt(q / gray.length) + 8
  let x = Float32Array.from(gray, v => (v - s) / q), H = m.h, W = m.wd, C = 1
  m.ch.forEach((N, i) => { x = convPool(x, H, W, C, m.w['c' + i], m.w['cb' + i], N); H >>= 1; W >>= 1; C = N })
  const o = dense(dense(x, m.w.d0, m.w.db0, true), m.w.d1, m.w.db1, false); return [0, 1, 2, 3].map(i => softmax([...o.slice(i * 11, i * 11 + 11)]))
}
// nets: trained networks. looks: 32x96 brightness crops of the same display. Every network reads every crop and the odds are averaged.
export function readMeter(nets, looks) {
  const sum = [0, 1, 2, 3].map(() => new Float64Array(11)); for (const m of nets) for (const g of looks) digits(m, g).forEach((p, i) => p.forEach((v, k) => sum[i][k] += v / nets.length / looks.length))
  let text = '', sure = 1; for (const p of sum) { const k = p.indexOf(Math.max(...p)); sure *= p[k]; text += k === 10 ? ' ' : k }
  const ok = /^ *\d+$/.test(text); return { value: ok ? +text : null, sure: ok ? sure : 0 }
}

// Evidence for the verdict. Anything missing is left undefined; the networks were trained with gaps.
// can: ppm. lo/hi: tap ppm (equal when measured). cc/tc: chlorine strip for can/tap, 0 none, 1 trace, 2 clear.
// ch/th: hardness strip step 0-5 for can/tap. drop: can residue divided by tap residue. foam: 1 can foams more, 0 same, -1 tap more.
export const GROUPS = { can: e => e.can != null, cl: e => e.cc != null && e.tc != null, hd: e => e.ch != null && e.th != null, drop: e => e.drop != null, foam: e => e.foam != null }
export const present = e => Object.keys(GROUPS).filter(k => GROUPS[k](e))
function inputs(e, use) {
  const on = k => use.includes(k) && GROUPS[k](e) ? 1 : 0, a = on('can'), c = on('cl'), h = on('hd'), d = on('drop'), f = on('foam'), lt = Math.log1p(Math.sqrt(e.lo * e.hi)), lc = a ? Math.log1p(e.can) : 0
  return [a * (lc - 4), lt - 5.5, Math.log(e.hi / e.lo), a * (lc - lt), a, c && e.cc, c && e.tc, c, h && e.ch - 2, h && e.th - 2, h && e.ch - e.th, h, d && Math.log(Math.min(5, Math.max(.005, e.drop))), d, f && e.foam, f]
}
// what every unit in one network is doing for this evidence, layer by layer
export function layers(n, e, use = present(e)) { const L = [inputs(e, use)]; n.W.forEach((W, l) => { const x = L[l], t = n.b[l].map((b0, j) => b0 + x.reduce((s, v, i) => s + v * W[i][j], 0)); L.push(l < n.W.length - 1 ? t.map(v => Math.max(0, v)) : softmax(t)) }); return L }
export function odds(model, e, use = present(e)) {
  const v = inputs(e, use), sum = [0, 0, 0]
  for (const n of model.nets) { let x = v; n.W.forEach((W, l) => { x = n.b[l].map((b0, j) => { let t = b0; for (let i = 0; i < x.length; i++) t += x[i] * W[i][j]; return l < n.W.length - 1 ? Math.max(0, t) : t }) }); softmax(x).forEach((p, i) => sum[i] += p / model.nets.length) }
  return { ro: sum[0], tap: sum[1], mix: sum[2] }
}
