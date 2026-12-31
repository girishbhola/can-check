// Starts the app: where you are, the tabs, and the views.
import { $, el, S, store, states, citiesIn, places, city, setCity, nearest, tapLevel, tapText, onChange, changed, geo } from './core.js'
import { rise, tick, count, replay } from './lib/motion.js'
import { indiaMap } from './lib/india.js'
if (store.prefs.city) setCity(store.prefs.city, false)
const pairs = [['w-state', 'w-city'], ['s-state', 's-city']]
for (const [a, b] of pairs) { $(a).append(...states.map(s => new Option(s))); $(a).onchange = () => setCity([...citiesIn($(a).value)].sort((x, y) => y[4] - x[4])[0][0]); $(b).onchange = () => setCity($(b).value) }
const plain = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), index = places.map(c => [plain(c[1]), c])
$('w-q').oninput = () => { const q = plain($('w-q').value); $('w-hits').replaceChildren(...(q.length < 2 ? [] : index.filter(x => x[0].includes(q)).sort((a, b) => b[0].startsWith(q) - a[0].startsWith(q) || b[1][4] - a[1][4]).slice(0, 6).map(([, c]) => el('li', [el('button', [el('b', c[1]), el('span', c[7], 'note')], '', { type: 'button', onclick: () => { setCity(c[0]); $('w-q').value = ''; $('w-hits').replaceChildren() } })])))) }
// GPS, only when asked
function locate(say) {
  const no = t => { say.textContent = t }, pol = document.permissionsPolicy || document.featurePolicy
  if (!navigator.geolocation || pol?.allowsFeature && !pol.allowsFeature('geolocation')) return no('This preview can’t use GPS. It works once the app is on your own site. Choose your city instead.')
  say.textContent = 'Finding you…'
  navigator.geolocation.getCurrentPosition(p => { const n = nearest(p.coords.latitude, p.coords.longitude); if (n.km > 150) return no('You seem to be outside India. Choose a city instead.'); setCity(n.id); say.textContent = `Set to ${n.name}, ${n.state}.`; $('ask').hidden = true }, e => no(e.code === 1 ? 'Location was refused. Choose your city instead.' : 'Your phone couldn’t find a position. Choose your city instead.'), { timeout: 12000, maximumAge: 6e5 })
}
$('w-gps').onclick = () => locate($('w-gsay')); $('ask-yes').onclick = () => locate($('ask-say')); const closeAsk = () => { $('ask').hidden = true; store.prefs.asked = 1; store.savePrefs() }; $('ask-no').onclick = () => { closeAsk(); $('where').showModal() }; $('ask-x').onclick = closeAsk
$('ask').hidden = !!(store.prefs.city || store.prefs.asked)
let shown = null
function placeNow() {
  const c = city(), t = tapLevel(), own = store.prefs.taps?.[c.id], g = geo.gw[c.id], b = geo.bis[c.id]
  $('place').querySelector('span').textContent = c.name.split(' (')[0]
  for (const [a, x] of pairs) { $(a).value = c.state; if ($(x).dataset.state !== c.state) { $(x).dataset.state = c.state; $(x).replaceChildren(...citiesIn(c.state).map(y => new Option(y[1], y[0]))) } $(x).value = c.id }
  $('w-tap').value = own || ''; $('w-say').textContent = own ? 'Using your own tap reading.' : `Using ${tapText(t)} mg/L. Your own reading makes answers much sharper.`
  $('c-name').textContent = c.name; $('c-state').textContent = c.state === c.name ? 'India' : c.state
  if (shown && shown !== c.id) { replay($('c-name'), 'swapin'); replay($('place'), 'nudge') }
  const gw = g || Math.round(c.est / 10) * 10; if (shown !== c.id) count($('c-gw'), gw); shown = c.id
  void (g || 0); $('c-gwn').textContent = g ? 'mg/L groundwater average nearby, from Central Ground Water Board stations' : `mg/L groundwater, estimated from the nearest measured cities. Likely ${Math.round(c.est * Math.exp(-1.28 * c.sd) / 10) * 10}–${Math.round(c.est * Math.exp(1.28 * c.sd) / 10) * 10}`
  $('c-tap').textContent = t.lo === t.hi ? t.lo : `${t.lo}–${t.hi}`; $('c-tapn').textContent = own ? 'mg/L, your own tap reading' : t.guess ? 'mg/L, a rough tap range worked out from the groundwater' : 'mg/L, published range for tap water here'
  $('c-bisbox').hidden = !b; if (b) { $('c-bis').textContent = `${b[1] - b[0]} of ${b[1]}`; $('c-bisn').textContent = `tap samples passed the Bureau of Indian Standards test in 2019${b[2] ? `. The city failed on ${b[2]} measure${b[2] > 1 ? 's' : ''}` : ''}` }
}
$('place').onclick = () => $('where').showModal(); $('where').addEventListener('click', e => { if (e.target === $('where')) $('where').close() })
$('w-ok').onclick = () => { const v = $('w-tap').value.trim(); store.prefs.taps ??= {}; if (/^\d{1,4}$/.test(v) && +v) store.prefs.taps[city().id] = +v; else if (!v) delete store.prefs.taps[city().id]; store.savePrefs(); $('where').close(); changed() }
placeNow(); onChange(placeNow); indiaMap($('india'), $('zoom'))
// what you can see first comes first; the rest loads while you look at it
const views = l => Promise.all(l.map(v => import(`./views/${v}.js`).catch(() => console.warn(`The ${v} part didn’t load. Reload when you’re back online.`))))
await views(['check', 'home', 'news']); globalThis.appReady = true; dispatchEvent(new Event('app-ready')); rise(); tick()
await new Promise(r => globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 250 }) : setTimeout(r, 60))
await views(['shops', 'tests', 'cans', 'how', 'learn', 'lab', 'explore']); rise(); tick()
// if a phone's browser refused the font files, load their bytes directly
document.fonts?.ready.then(async () => { for (const [n, f] of [['Can Inter', 'inter'], ['Can Devanagari', 'devanagari']]) { if (n === 'Can Devanagari' && document.fonts.check('16px "Can Inter"') && [...document.fonts].some(x => x.family.includes('Can Inter') && x.status === 'loaded')) break; if ([...document.fonts].some(x => x.family.replace(/"/g, '') === n && x.status === 'loaded')) continue; try { const b = await fetch(`fonts/${f}.woff2`).then(r => r.arrayBuffer()); document.fonts.add(await new FontFace(n, b, { weight: '100 900' }).load()) } catch { } } dispatchEvent(new Event('resize')) })
store.load().then(n => { S.net = n; changed() }).catch(e => { $('status').textContent = e.message })
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { })
