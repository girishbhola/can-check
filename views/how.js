import { $, el, verdict, meterScores, store, S, judge, real, geo, places } from '../core.js'
import { count, cascade } from '../lib/motion.js'
import { decisionMap, mapPos, mapVal } from '../lib/draw.js'
import { odds } from '../lib/nn.js'
import { brain } from '../lib/brain.js'
import { callOf } from '../lib/check.js'
import { idOf } from './check.js'
const pc = x => (x * 100).toFixed(1).replace(/\.0$/, '') + '%', mm = meterScores.metrics, vm = verdict.metrics
const mt = meterScores.together
$('k1').textContent = pc(mt.exact_when_confident)
$('n1').textContent = `right when confident, on ${mm.test_images.toLocaleString('en-IN')} computer-drawn screens in digit styles it never trained on. Two networks read each photo together, and were confident on ${pc(mt.share_confident)} of them.`
$('k2').textContent = pc(vm.tds.strong.right)
$('n2').textContent = `right when it says “Looks like” from TDS alone, on ${verdict.test_cases.toLocaleString('en-IN')} simulated cans. Counting its “Probably” answers too, ${pc(vm.tds.likely.right)}.`
$('acc').append(el('tr', ['Evidence', 'Gives an answer', 'Right when it does', 'Tap called RO'].map(t => el('th', t))), ...[['TDS alone', 'tds'], ['TDS and hardness strips', 'tds_hardness'], ['TDS and chlorine strips', 'tds_chlorine'], ['Everything', 'all'], ['Strips, drop and foam, no meter', 'no_meter']].map(([t, k]) => el('tr', [el('th', t), ...[vm[k].likely.answers, vm[k].likely.right, vm[k].likely.tap_called_RO].map(x => el('td', pc(x)))])), el('tr', [el('th', 'The previous version, TDS alone'), ...[vm.previous_version.answers, vm.previous_version.right, vm.previous_version.tap_called_RO].map(x => el('td', pc(x)))]))
$('blend').textContent = `A supplier who mixes RO and tap water can still pass. In the simulation ${pc(vm.tds.likely.mixed_called_RO)} of mixed cans were called RO from TDS alone, and ${pc(vm.all.likely.mixed_called_RO)} with every test.`
$('mode').textContent = store.shared ? 'Readings are shared between buyers.' : 'Readings you add stay on this phone until sharing is switched on.'
// the AI against real published readings of treated water
const est = n => { const c = places.filter(p => p[1] === n).sort((a, b) => b[4] - a[4])[0], t = geo.tap[c[0]]; return t ? [t[0], t[1]] : [c[5] * Math.exp(-1.28 * c[6]) * .6, c[5] * Math.exp(1.28 * c[6])] }
const run = (can, [lo, hi]) => { const e = { can, lo, hi }; return callOf(verdict, odds(verdict, e), e)?.call || 'unsure' }, sets = [
  ['Bottled water, Indore 2009', real.indore.tds, est('Indore'), real.indore.src], ['20-litre jars, Delhi, before 2017', real.jar20.rows.filter(r => r.tds).map(r => r.tds), est('Delhi'), real.jar20.src], ['Home RO units, Srinagar', real.srinagar.rows.map(r => r.ro), [real.srinagar.rows[0].tap, real.srinagar.rows[0].tap], real.srinagar.src], ['Village RO plant, Nagla Chandi', [real.nagla.ro], [real.nagla.raw, real.nagla.raw], real.nagla.src]]
const tally = c => ({ ro: c.filter(x => x === 'ro').length, tap: c.filter(x => x === 'tap').length, un: c.filter(x => x === 'unsure' || x === 'mix').length }), done = sets.map(([n, v, t, u]) => [n, v.length, tally(v.map(x => run(x, t))), u]), sum = k => done.reduce((t, d) => t + d[2][k], 0), total = done.reduce((t, d) => t + d[1], 0)
$('real-lead').textContent = `${total} published readings of treated water from four sources. None were used to train the verdict directly, though most helped set the simulation’s salt levels. A good result is RO, or silence.`
$('r-ro').closest('.realn').addEventListener('seen', () => { count($('r-ro'), sum('ro')); count($('r-un'), sum('un')); count($('rt-tap'), sum('tap')) })
$('realt').append(el('tr', ['Source', 'Count', 'RO', 'Can’t tell or mixed', 'Tap'].map(t => el('th', t))), ...done.map(([n, k, c, u]) => el('tr', [el('th', [el('a', n, '', { href: u, target: '_blank', rel: 'noopener' })]), el('td', k), el('td', c.ro), el('td', c.un), el('td', c.tap)])))
const rp = tally(real.raipur.tds.map(x => run(x, est('Raipur')))); $('real-note').textContent = `On the 20 “RO purified” samples from Raipur, where nobody knows what each really was, it says RO for ${rp.ro}, tap for ${rp.tap} and can’t tell or mixed for ${rp.un}.`
cascade($('realt')); cascade($('acc'))
// the map of decisions
const box = $('map'), cv = $('map-c'); decisionMap(cv, verdict)
let p = { can: 60, tap: 400 }, think = null
function put() {
  const a = mapPos(p.can, p.tap), e = { can: p.can, lo: p.tap, hi: p.tap }, o = odds(verdict, e), h = callOf(verdict, o, e), k = h ? (h.tier === 'strong' ? 'looks like ' : 'probably ') + { ro: 'RO', tap: 'tap', mix: 'mixed' }[h.call] : 'can’t tell'
  $('map-p').style.left = a.x * 100 + '%'; $('map-p').style.top = a.y * 100 + '%'; $('x-can').value = Math.round(a.x * 1000); $('x-tap').value = Math.round((1 - a.y) * 1000)
  $('map-t').textContent = `Can ${p.can} ppm, tap ${p.tap} ppm: ${k}`; $('map-o').textContent = `RO ${Math.round(o.ro * 100)}%, tap ${Math.round(o.tap * 100)}%, mixed ${Math.round(o.mix * 100)}%`; think?.()
}
const move = e => { const r = box.getBoundingClientRect(); p = mapVal(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); put() }
box.onpointerdown = e => { box.setPointerCapture(e.pointerId); move(e) }; box.onpointermove = e => { if (e.buttons) move(e) }
$('x-can').oninput = $('x-tap').oninput = () => { p = mapVal($('x-can').value / 1000, 1 - $('x-tap').value / 1000); put() }
const sync = () => { if (S.cur) { const j = judge(idOf(S.cur), { batch: S.cur.batch, own: S.cur.own }); if (j.value != null) p = { can: j.value, tap: Math.round(Math.sqrt(j.tap.lo * j.tap.hi)) } } put() }
think = brain($('brain'), verdict, () => ({ can: p.can, lo: p.tap, hi: p.tap }))
sync(); addEventListener('hashchange', () => { if (location.hash === '#how') sync() })
const srcs = [['RO salt removal (DuPont)', 'https://www.dupont.com/water/technologies/reverse-osmosis-ro.html'], ['packaged water readings', 'https://www.sciencedirect.com/science/article/pii/S1687850725008404'], ['20-litre jar tests', 'https://consumeraffairs.gov.in/public/upload/admin/cmsfiles/consumer_products/20-Litre_Packaged_Drinking_Water_consumer_products.pdf'], ['tap ranges (Alkin)', 'https://alkinwater.co.in/blog/water-tds-guide-indian-cities'], ['tap ranges (Boon)', 'https://helloboon.com/tds-water-quality/tds-in-drinking-water-india-safe-level/'], ['dried-drop study', 'https://pubs.rsc.org/en/content/articlelanding/2020/an/c9an01624d'], ['RO samples, Raipur', real.raipur.src], ['groundwater by city, from CGWB data', 'https://helloboon.com/water-quality-tds/'], ['towns and coordinates: GeoNames, CC BY 4.0', 'https://www.geonames.org/'], ['tap water survey 2019', 'https://www.orfonline.org/expert-speak/quality-of-water-in-indias-state-capitals-58308/'], ['germ vial times', 'https://www.indiawaterportal.org/water-quality-and-pollution/pollution/h2s-strip-test-water-quality-testing-kit-bacteriological-contamination'], ['germ vial limits (Eawag)', 'https://www.eawag.ch/fileadmin/Domain1/Abteilungen/sandec/publikationen/WST/usefulness_hydrogen.pdf'], ['FSSAI testing scheme', 'https://www.fssai.gov.in/upload/advisories/2025/12/6944f19f64122Scheme%20of%20Testing%20PDW%20MW.pdf'], ['container cleaning (CDC)', 'https://cdc.gov/water-emergency/about/how-to-create-and-store-an-emergency-water-supply.html']]
$('src').append('Sources: ', ...srcs.flatMap(([t, u], i) => [el('a', t, '', { href: u, target: '_blank', rel: 'noopener' }), i < srcs.length - 1 ? ', ' : '.']))
