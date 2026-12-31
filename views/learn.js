import { $, el, icon, real, city, onChange, svg } from '../core.js'
import { scene, between, ease, words, calm, count, tick, cascade } from '../lib/motion.js'

// 1. The membrane: salts bounce, water passes. A simplified drawing with a stated assumption.
const cv = $('mem'), g = cv.getContext('2d'); let mode = 'ro', feed = 400, live = false, P = []
const KEEP = { ro: .03, filter: 1, mix: .4 }
function out() { return Math.round(feed * KEEP[mode]) }
function reset() { const n = Math.round(24 + feed / 9); P = Array.from({ length: n }, () => ({ x: Math.random() * .46, y: Math.random(), vx: .0012 + Math.random() * .0016, vy: (Math.random() - .5) * .0016, salt: true, pass: Math.random() < KEEP[mode] })).concat(Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), vx: .0022 + Math.random() * .002, vy: (Math.random() - .5) * .0006, salt: false, pass: true }))) }
function size() { const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(1, r.width * k); cv.height = Math.max(1, r.height * k) }
function paint() {
  const W = cv.width, H = cv.height, m = W * .5; g.clearRect(0, 0, W, H); g.fillStyle = '#0d2b57'; g.fillRect(0, 0, m, H); g.fillStyle = '#0a4d8f'; g.fillRect(m, 0, W - m, H)
  for (const p of P) {
    const r = p.salt ? W / 130 : W / 260
    if (p.x > 1.02) { p.x = -.02; p.y = Math.random(); if (p.salt) p.pass = Math.random() < KEEP[mode] }
    if (p.salt && !p.pass && p.x > .478 && p.vx > 0) { p.vx *= -1; p.vy = (Math.random() - .5) * .004 } if (p.x < 0 && p.vx < 0) { p.vx *= -1; p.pass = Math.random() < KEEP[mode] * .02 }
    p.x += p.vx; p.y += p.vy; if (p.y < 0 || p.y > 1) p.vy *= -1
    g.beginPath(); g.arc(p.x * W, p.y * H, r, 0, 7); g.fillStyle = p.salt ? '#ffb340' : 'rgba(170,220,255,.5)'; g.fill()
  }
  g.fillStyle = mode === 'filter' ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.85)'; const s = H / 26; for (let y = 0; y < H; y += s) g.fillRect(m - W / 260, y, W / 130, s * (mode === 'filter' ? .3 : mode === 'mix' ? .55 : .8))
}
function loop() { if (!live) return; paint(); if (!calm) requestAnimationFrame(loop) }
new IntersectionObserver(e => { const was = live; live = e[0].isIntersecting; if (live && !was) { size(); loop() } }).observe(cv)
addEventListener('resize', () => { size(); if (live) paint() })
function setMem() { $('mem-in').textContent = feed; count($('mem-out'), out(), v => Math.round(v), 500); $('mem-say').textContent = { ro: 'Reverse osmosis pushes water through a skin so fine that most salts stay behind.', filter: 'An ordinary filter catches dirt. Salts pass straight through, so the number barely moves.', mix: 'Mix some tap water back in and the number lands in between. It’s cheaper, and hard to prove.' }[mode]; for (const b of document.querySelectorAll('#mem-mode button')) b.setAttribute('aria-pressed', b.value === mode); reset(); if (calm) { size(); paint() } }
for (const b of document.querySelectorAll('#mem-mode button')) b.onclick = () => { mode = b.value; setMem() }
$('mem-feed').oninput = e => { feed = +e.target.value; setMem() }
const fit = () => { feed = Math.min(1500, Math.max(50, Math.round(city().est / 10) * 10)); $('mem-feed').value = feed; $('mem-city').textContent = `Starts at the groundwater estimate for ${city().name}: ${feed} mg/L.`; setMem() }; fit(); onChange(fit)

// 2. One sentence that lights up
const say = words($('blind-text')); scene($('blind'), p => { say(between(p, .05, .75)); [...$('blind-icons').children].forEach((c, i) => { const k = ease(between(p, .55 + i * .06, .72 + i * .06)); c.style.opacity = k; c.style.transform = `translateY(${(1 - k) * 40}px)` }) })

// 3. The label, part by part
const SPOTS = [[90, 13, 'Brand name', 'It should match the cap and the seal. A mismatch can mean a refilled jar.'], [7.5, 38.5, 'FSSAI licence number', '14 digits. It starts with 1 for a licence or 2 for a small-business registration. Look it up.'], [7.5, 53, 'Batch number', 'It ties your can to one day’s filling. Without it, nobody can trace a problem.'], [7.5, 66, 'Packing date', 'Buy the freshest can. A missing date is a reason to walk away.'], [7.5, 79, 'Best before', 'Real 20-litre jars tested by Consumer Voice carried anything from 30 days to 3 months.'], [78, 70, 'Barcode', 'It names the product, not the can. Every can has the same one, so it proves nothing by itself.']]
$('spots').append(...SPOTS.map(([x, y], i) => { const b = el('button', String(i + 1), '', { ariaLabel: SPOTS[i][2], onclick: () => { const s = $('tag-scene'), r = s.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (i + .5) / SPOTS.length * (r.height - innerHeight), behavior: calm ? 'auto' : 'smooth' }) } }); b.style.left = x + '%'; b.style.top = y + '%'; return b })); let spot = -1
scene($('tag-scene'), p => { const i = Math.min(SPOTS.length - 1, Math.floor(p * SPOTS.length)); $('tag-art').style.transform = calm ? '' : `perspective(1400px) rotateY(${(.5 - p) * 16}deg) rotateX(${(p - .5) * 5}deg)`; $('tag-art').style.setProperty('--lean', (.5 - p) * 2); if (i === spot) return; spot = i;[...$('spots').children].forEach((b, k) => b.classList.toggle('on', k === i)); const t = $('tag-text'); t.classList.remove('go'); void t.offsetWidth; t.classList.add('go'); $('tag-h').textContent = SPOTS[i][2]; $('tag-p').textContent = SPOTS[i][3] })

// 4. The journey of a can
const STOPS = [['The plant', 'RO strips out most salts. UV or ozone usually follows, to kill germs.', 'https://www.dupont.com/water/technologies/reverse-osmosis-ro.html', 'DuPont'], ['The storage tank', 'Telangana inspectors found algae and rust in tanks in December 2026, after the water had been treated.', 'https://neosciencehub.com/algae-rust-and-missing-tests-telangana-suspends-six-packaged-water-makers-as-hyderabad-leans-harder-on-bought-water/', 'NeoScienceHub'], ['The jar', 'In Kathmandu, gut germs in jar water were linked to scratched and dented jars.', 'https://www.researchgate.net/publication/387844044_Assessment_of_Physico-Chemical_and_Bacteriological_Quality_of_Jar_Water_Marketed_In_Kathmandu_Metropolitan_City', 'Kathmandu study'], ['The shop', 'Delhi Police seized fake caps, stickers and barcodes used on branded 20-litre jars in June 2025.', 'https://www.tribuneindia.com/news/delhi/fake-packaged-water-racket-busted-in-shakurpur-2-held/amp', 'The Tribune'], ['Your dispenser', 'A 2026 review found dispensers were often dirtier than the tap water feeding them.', 'https://www.news-medical.net/news/20260116/Water-dispensers-may-contain-more-bacteria-than-tap-water.aspx', 'News-Medical']]
$('stops').append(...STOPS.map(([h, t, u, s], i) => el('li', [el('b', h), el('p', [t + ' ', el('a', s, '', { href: u, target: '_blank', rel: 'noopener' })])])))
scene($('trip'), p => { const L = $('trip-line'), n = STOPS.length, at = p * (n - 1); L.style.setProperty('--p', p);[...$('stops').children].forEach((c, i) => { const d = Math.abs(at - i); c.style.opacity = calm ? 1 : Math.max(.12, 1 - d * 1.1); c.style.transform = calm ? '' : `translateY(${(i - at) * 14}px) scale(${1 - Math.min(.08, d * .06)})` }); $('trip-dirt').textContent = ['Germs: very few', 'Germs: can grow here', 'Germs: hide in scratches', 'Germs: unknown refill', 'Germs: grow in the pipes'][Math.round(at)] })

// 5. Raipur: twenty real samples
const R = real.raipur.tds, box = $('raipur-dots'), TOP = 760
box.append(...[500, 250, 0].map(v => { const l = el('i', [el('em', v + ' mg/L')]); l.style.bottom = v / TOP * 100 + '%'; return l }), ...[...R].sort((a, b) => a - b).flatMap((v, i) => { const d = el('span', null, v > 500 ? 'high' : v > 250 ? 'mid' : ''); d.title = `${v} mg/L`; d.style.left = (i + .5) / R.length * 100 + '%'; d.dataset.v = v; const u = el('u'); u.style.left = d.style.left; return [d, u] }))
scene($('raipur'), p => { const k = between(p, .05, .55);[...box.querySelectorAll('span')].forEach((d, i) => { const q = calm ? 1 : ease(between(k, i / R.length * .7, i / R.length * .7 + .3)); d.style.bottom = d.dataset.v / TOP * 100 * q + '%'; d.style.opacity = q; const u = d.nextSibling, z = d.dataset.v / TOP * q; u.style.opacity = q * (.5 - z * .38); u.style.transform = `translateX(-50%) scale(${1 + z * 2.4},${1 + z})` }); const n = R.filter(v => v > 500).length, c = calm ? 1 : between(p, .5, .7); $('raipur-n').textContent = Math.round(n * c); $('raipur-end').style.opacity = calm ? 1 : between(p, .62, .8) })
$('raipur-src').href = real.raipur.src

// 6. Real brands, real lab
$('jar-table').append(el('tr', ['20-litre jar', 'TDS', 'Germs'].map(t => el('th', t))), ...real.jar20.rows.map(r => el('tr', [el('th', r.brand), el('td', r.tds ? [(() => { const i = el('i'); i.style.width = r.tds + '%'; return el('div', [i], 'tbar') })(), r.tds + ' mg/L'] : 'not given'), el('td', [el('span', [icon(r.germs.startsWith('Failed') ? 'bad' : 'ok'), r.germs], 'cell ' + (r.germs.startsWith('Failed') ? 'bad' : 'ok'))])]))); $('jar-src').href = real.jar20.src; cascade($('jar-table'))

addEventListener('hashchange', () => setTimeout(tick, 60))
