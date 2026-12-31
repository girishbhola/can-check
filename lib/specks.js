// Finds bits moving in water, live. Each frame goes through four steps:
// 1 a running Gaussian model of the still background, 2 bright blobs that differ from it, 3 a Kalman filter that follows each blob, 4 a small network that says bubble, bit or noise.
let NET = null
export const setNet = n => { NET = n }
export function tracker(W, H) {
  const N = W * H, mean = new Float32Array(N), va = new Float32Array(N).fill(36), fg = new Uint8Array(N), stack = new Int32Array(N); let n = 0, tracks = [], id = 0, shaky = 0
  function step(g, dt) {
    n++; if (n === 1) { mean.set(g); return { blobs: [], tracks, shaky: false, warm: false } }
    const learn = n < 12 ? .25 : .035; let on = 0
    for (let i = 0; i < N; i++) { const d = g[i] - mean[i], s = Math.sqrt(va[i]); const hit = n > 8 && d > Math.max(7, 3.6 * s); fg[i] = hit ? 1 : 0; on += hit; const a = hit ? learn * .3 : learn; mean[i] += a * d; if (!hit) va[i] = Math.max(2, va[i] + a * (d * d - va[i])) }
    if (on > N * .05) { shaky = 10; tracks = []; n = Math.min(n, 2); return { blobs: [], tracks, shaky: true, warm: false } } if (shaky) shaky--
    const blobs = []
    for (let i = 0; i < N; i++) if (fg[i] === 1) { let top = 0, a = 0, sx = 0, sy = 0, sw = 0; stack[top++] = i; fg[i] = 2
      while (top) { const p = stack[--top], x = p % W, y = p / W | 0, w = g[p] - mean[p]; a++; sw += w; sx += x * w; sy += y * w; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = Y * W + X; if (fg[q] === 1) { fg[q] = 2; stack[top++] = q } } }
      if (a >= 2 && a <= N * .004) blobs.push({ x: sx / sw / H, y: sy / sw / H, a, w: sw / a }) }
    // Kalman filter per track: position and speed on each axis share one covariance
    const Q = .35, R = 2.2e-5; for (const t of tracks) { t.x += t.vx * dt; t.y += t.vy * dt; const [a, b, d] = t.P; t.P = [a + 2 * b * dt + d * dt * dt + Q * dt ** 3 / 3, b + d * dt + Q * dt * dt / 2, d + Q * dt]; t.hit = false }
    const pairs = []; tracks.forEach((t, i) => blobs.forEach((b, j) => { const S = t.P[0] + R, m = ((b.x - t.x) ** 2 + (b.y - t.y) ** 2) / S; if (m < 14) pairs.push([m + 3 * Math.abs(Math.log(b.a / t.a)), i, j]) })); pairs.sort((a, b) => a[0] - b[0]); const used = new Set()
    for (const [, i, j] of pairs) { const t = tracks[i], b = blobs[j]; if (t.hit || used.has(j)) continue; used.add(j); t.hit = true; const S = t.P[0] + R, k0 = t.P[0] / S, k1 = t.P[1] / S, ex = b.x - t.x, ey = b.y - t.y; t.x += k0 * ex; t.y += k0 * ey; t.vx += k1 * ex; t.vy += k1 * ey; const [p0, p1, p2] = t.P; t.P = [(1 - k0) * p0, (1 - k0) * p1, p2 - k1 * p1]; t.a += .2 * (b.a - t.a); t.miss = 0; t.age += dt; t.path.push([b.x, b.y, b.a, b.w, dt]); if (t.path.length > 60) t.path.shift() }
    for (const t of tracks) if (!t.hit) { t.miss++; t.age += dt }
    tracks = tracks.filter(t => t.miss < 6 && t.x > -.05 && t.y > -.05 && t.x < W / H + .05 && t.y < 1.05)
    blobs.forEach((b, j) => { if (!used.has(j) && tracks.length < 160) tracks.push({ id: ++id, x: b.x, y: b.y, vx: 0, vy: 0, P: [R, 0, .12], a: b.a, miss: 0, age: 0, path: [[b.x, b.y, b.a, b.w, dt]], kind: null }) })
    if (NET) for (const t of tracks) if (t.path.length >= 10 && t.hit) { const p = judge(feats(t)); t.odds = t.odds ? t.odds.map((v, i) => .7 * v + .3 * p[i]) : p; const m = Math.max(...t.odds); t.kind = m > .6 ? ['bit', 'bubble', 'noise'][t.odds.indexOf(m)] : null }
    return { blobs, tracks, shaky: shaky > 0, warm: n > 14 }
  }
  return { step }
}
export function feats(t) {
  const p = t.path, n = p.length; let T = 0; const s = [0]; for (let i = 1; i < n; i++) { T += p[i][4]; s.push(T) } T = Math.max(T, .05)
  const fit = k => { let mt = 0, m = 0; for (let i = 0; i < n; i++) { mt += s[i]; m += p[i][k] } mt /= n; m /= n; let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (s[i] - mt) * (p[i][k] - m); b += (s[i] - mt) ** 2 } const v = a / Math.max(b, 1e-6); let r = 0; for (let i = 0; i < n; i++) r += (p[i][k] - m - v * (s[i] - mt)) ** 2; return [v, Math.sqrt(r / n)] }
  const [vx, rx] = fit(0), [vy, ry] = fit(1), [va, ra] = fit(2), ma = p.reduce((q, x) => q + x[2], 0) / n, mw = p.reduce((q, x) => q + x[3], 0) / n; let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const net = Math.hypot(p[n - 1][0] - p[0][0], p[n - 1][1] - p[0][1]), h = n >> 1, half = (a, b) => { const d = s[b] - s[a]; return (p[b][1] - p[a][1]) / Math.max(d, .03) }
  return [vy * 5, Math.abs(vx) * 5, Math.log(Math.hypot(vx, vy) + .003) + 3, rx * 100, ry * 100, net / Math.max(len, 1e-4), net * 8, Math.log(ma) - 1.5, ra / ma, mw / 40 - 1, Math.min(2, T), half(h, n - 1) * 5 - half(0, h) * 5]
}
export function judge(f) { let x = f.map((v, i) => Math.max(-6, Math.min(6, (v - NET.mu[i]) / NET.sd[i]))); NET.W.forEach((W, l) => { x = NET.b[l].map((b, j) => { let t = b; for (let i = 0; i < x.length; i++) t += x[i] * W[i][j]; return l < NET.W.length - 1 ? Math.tanh(t) : t }) }); const m = Math.max(...x), e = x.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b); return e.map(v => v / s) }
