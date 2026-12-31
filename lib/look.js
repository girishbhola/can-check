// Two small photo readers: how much residue dried drops left, and whether a germ vial went black.
const pixels = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data
const pick = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)]
const greys = c => { const d = pixels(c), o = new Float32Array(c.width * c.height); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; return o }
// Tap drop on the left, can drop on the right. Residue shows as fine bright-dark texture, so measure texture above the plate's own.
export function drops(c) {
  const g = greys(c), w = c.width, h = c.height, B = Math.max(6, Math.round(w / 60)), nx = w / B | 0, ny = h / B | 0, E = new Float32Array(nx * ny)
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let s = 0, q = 0, n = 0; for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const v = g[(y * B + j) * w + x * B + i]; s += v; q += v * v; n++ } E[y * nx + x] = Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) }
  const floor = pick(E, .3) * 1.5 + .5, side = a => { let t = 0, n = 0; for (let y = ny * .06 | 0; y < ny * .94; y++) for (let x = nx * (a + .03) | 0; x < nx * (a + .47); x++) { t += Math.max(0, E[y * nx + x] - floor); n++ } return t / n }
  const tap = side(0), can = side(.5), ratio = can / Math.max(tap, .01)
  return { tap, can, ratio, call: tap < 1 ? 'faint' : ratio < .4 ? 'less' : ratio > .75 ? 'same' : 'between' }
}
export function vial(c) {
  const g = greys(c), w = c.width, h = c.height, white = pick(g.filter((_, i) => i % 7 === 0), .95); let dark = 0, n = 0
  for (let y = h * .5 | 0; y < h * .82; y++) for (let x = w * .4 | 0; x < w * .6; x++) { dark += g[y * w + x] < white * .27; n++ }
  return { dark: dark / n, call: white < 90 ? 'dim' : dark / n > .6 ? 'black' : dark / n > .25 ? 'partly' : 'notblack' }
}
// Is this camera frame good enough to read? Checks light, glare and focus (variance of the Laplacian).
export function quality(c) {
  const g = greys(c), w = c.width, h = c.height; let m = 0, hot = 0, s = 0, q = 0, n = 0
  for (const v of g) { m += v; hot += v > 250 } m /= g.length; hot /= g.length
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) { const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; q += l * l; n++ }
  const sharp = q / n - (s / n) ** 2
  return m < 55 ? 'Too dark. Find more light.' : hot > .18 ? 'Too much glare. Tilt the can or your phone.' : sharp < 60 ? 'Blurry. Hold still or move back a little.' : 'Good. Take the picture.'
}
