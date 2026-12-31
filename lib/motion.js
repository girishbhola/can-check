// Scroll-led motion. Things rise into place once, pinned scenes report how far through them you are, and tabs cross-fade.
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); e.target.dispatchEvent(new Event('seen')); seen.unobserve(e.target) } }), { rootMargin: '0px 0px -3% 0px' })
// looping effects stop while they are off the screen, which leaves the phone free for what you are looking at
const awake = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('away', !e.isIntersecting)), { rootMargin: '80px' }), watched = new WeakSet()
export const rise = (root = document) => { root.querySelectorAll('[data-rise]:not(.seen)').forEach(e => seen.observe(e)); root.querySelectorAll('.can,.bbox,.nart,.gart,.nstamp,#live,#call,#map-p').forEach(e => { if (!watched.has(e)) { watched.add(e); awake.observe(e) } }) }
const scenes = []; let due = false
// f(p, el): p runs 0 to 1 while the scene is pinned
export function scene(el, f) { scenes.push({ el, f, last: -1 }); tick() }
const bar = document.getElementById('bar')
function run() { due = false; bar?.style.setProperty('--read', Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))); for (const s of scenes) { const r = s.el.getBoundingClientRect(); if (!r.height || r.bottom < -200 || r.top > innerHeight + 200) continue; const flow = innerWidth <= 760 && s.el.matches('.flow'), p = Math.max(0, Math.min(1, flow ? (innerHeight * .85 - r.top) / (innerHeight * .4 + r.height / 2) : -r.top / Math.max(1, r.height - innerHeight))); if (Math.abs(p - s.last) > .0005) { s.last = p; s.f(p, s.el) } } }
export const tick = () => { if (!due) { due = true; requestAnimationFrame(run) } }
addEventListener('scroll', tick, { passive: true }); addEventListener('resize', () => { scenes.forEach(s => s.last = -1); tick() })
export const between = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a))), ease = t => 1 - (1 - t) ** 3
export function count(el, to, fmt = v => Math.round(v), ms = 700) { if (calm) { el.textContent = fmt(to); return } const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / ms); el.textContent = fmt(to * ease(k)); if (k < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }
export const swap = f => document.startViewTransition && !calm ? document.startViewTransition(f) : f()
// words light up one by one as the scene moves
export function words(el) { const t = el.textContent.trim().split(/\s+/); el.replaceChildren(...t.flatMap(w => { const s = document.createElement('span'); s.textContent = w; return [s, ' '] })); const s = [...el.children]; return p => s.forEach((w, i) => w.style.opacity = calm ? 1 : .16 + .84 * between(p, i / (s.length + 1), (i + 1.6) / (s.length + 1))) }

// play a CSS animation class again from the start
export const replay = (el, k) => { el.classList.remove(k); void el.offsetWidth; el.classList.add(k) }
// table rows slide in one after another when the table comes into view
const rows = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('wait'); rows.unobserve(e.target) } }), { threshold: .05 })
export function cascade(t) { [...t.rows].forEach((r, i) => r.style.setProperty('--i', i)); if (!calm) { t.classList.add('wait'); rows.observe(t) } }
// a ring spreads from where you press
if (!calm) addEventListener('pointerdown', e => { const b = e.target.closest?.('button,.btn'); if (!b || b.disabled) return; const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2, s = document.createElement('span'); s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left}px;top:${e.clientY - r.top}px`; b.append(s); s.onanimationend = () => s.remove() }, { passive: true })
// leans towards the pointer
export function tilt(area, el, max = 9) { if (calm || !matchMedia('(hover:hover)').matches) return; area.addEventListener('pointermove', e => { const r = area.getBoundingClientRect(); el.style.transform = `rotateY(${((e.clientX - r.left) / r.width - .5) * 2 * max}deg) rotateX(${(.5 - (e.clientY - r.top) / r.height) * max}deg)` }); area.addEventListener('pointerleave', () => { el.style.transform = '' }) }
