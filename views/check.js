import { $, el, icon, ago, json, picture, canvasOf, S, store, loadMeters, real, brands, isBrand, suppliers, known, offers, rupees, judge, tapText, city, callText, leanText, tone, verdict, onChange, changed, go, byName } from '../core.js'
import { brandCan } from '../lib/brand.js'
import { replay } from '../lib/motion.js'
export const tdsOf = b => real.jar20.rows.find(r => r.brand === b.name)?.tds
import { readMeter } from '../lib/nn.js'
import { parseLabel, labelChecks, findSupplier } from '../lib/check.js'
import { pen, setPen } from '../lib/draw.js'
import { reasons, nextTest } from '../lib/smart.js'
import { quality } from '../lib/look.js'
import { count, calm } from '../lib/motion.js'
import { shopCard, complaint } from '../lib/cards.js'

// ---- reading the label
let ocr
const simd = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]))
const abs = p => new URL(p, document.baseURI).href
function script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.append(s) }) }
function getOcr() {
  return ocr ??= (async () => {
    const [data] = await Promise.all([json('vendor/eng-traineddata.json').then(j => Uint8Array.from(atob(j.b64), c => c.charCodeAt(0))), script('vendor/tesseract.min.js')])
    return Tesseract.createWorker([{ code: 'eng', data }], 1, { workerPath: abs('vendor/worker.min.js'), corePath: abs(simd() ? 'vendor/tesseract-core-simd-lstm.wasm.js' : 'vendor/tesseract-core-lstm.wasm.js'), cacheMethod: 'none' })
  })().catch(e => { ocr = null; throw e })
}
let bar = null   // the barcode reader loads when the camera or a photo is first used
const getBar = () => bar ??= script('vendor/zxing-reader.js').then(() => ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => abs('vendor/' + f) }, fireImmediately: true })).catch(e => { bar = null; throw e })
async function barcode(canvas) { // two sizes, because small prints often decode at one and not the other
  try {
    await getBar(); for (const k of [1, .7]) {
      const c = k === 1 ? canvas : canvasOf(canvas, canvas.width, canvas.height, Math.max(canvas.width, canvas.height) * k)
      const hit = (await ZXingWASM.readBarcodes(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), { tryHarder: true, maxNumberOfSymbols: 4 })).find(r => r.isValid && r.text)
      if (hit) return hit.text
    }
  } catch { }
  return null
}
let job = 0
const nameIn = t => (t.split('\n').map(l => l.replace(/[^\w &.'-]/g, '').trim()).find(l => /[A-Za-z]{4}/.test(l) && !/packag|drink|water\s*20|batch|fssai|best before|packed|licen|litre|purif|treat|mineral water$/i.test(l)) || '').slice(0, 40)
const within = (s, p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('It took too long. Try again, or type the details below.')), s * 1000))])
function clean(src) { // grey, evenly lit copy: easier for the label network on shiny, shadowed cans
  const w = src.width, h = src.height, c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, w, h), d = im.data, G = 24, W = Math.ceil(w / G), H = Math.ceil(h / G), top = new Float32Array(W * H)
  const Y = i => d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = (y / G | 0) * W + (x / G | 0), v = Y((y * w + x) * 4); if (v > top[k]) top[k] = v }
  const lit = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0, n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = y + a, q = x + b; if (p >= 0 && q >= 0 && p < H && q < W) { t += top[p * W + q]; n++ } } lit[y * W + x] = Math.max(60, t / n) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.min(255, Y(i) * 255 / lit[(y / G | 0) * W + (x / G | 0)]) }
  g.putImageData(im, 0, 0); return c
}
async function readCan(canvas) {
  for (const k of ['cc', 'tc', 'ch', 'th']) $('e-' + k).value = ''; $('r-can').value = ''; $('r-note').textContent = $('m-note').textContent = ''; $('stage').hidden = true; pens()
  const id = ++job, t0 = performance.now(), code = await barcode(canvas)
  if (id !== job) return
  const quick = code && findSupplier(suppliers(), { code })
  S.cur = { code, supplier: quick || null, label: null, name: quick?.name || '' }
  if (quick) { show(); jump() }
  $('status').textContent = quick ? 'Supplier found from the barcode. Reading the label…' : 'Reading the label…'
  try {
    const { data } = await within(60, getOcr().then(o => o.recognize(clean(canvas)))); if (id !== job) return
    if ((data.text.match(/[A-Za-z0-9]/g) || []).length < 12 && !quick) throw new Error('Move closer so the label fills the picture, or type the details under “What the label says”.')
    let label = parseLabel(data.text)
    if (label.licence?.length !== 14 || !label.batch || !label.packed) { // read once more at another size and keep whatever the first pass missed
      const k = canvas.width > 1300 ? .7 : 1.6, c2 = document.createElement('canvas'); c2.width = canvas.width * k; c2.height = canvas.height * k; const g2 = c2.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(canvas, 0, 0, c2.width, c2.height)
      const again = parseLabel((await within(40, getOcr().then(o => o.recognize(clean(c2))))).data.text); if (id !== job) return
      label = { ...again, ...Object.fromEntries(Object.entries(label).filter(([, v]) => v)), licence: label.licence?.length === 14 ? label.licence : again.licence?.length === 14 ? again.licence : label.licence || again.licence, text: label.text }
    }
    // big brand lettering is often white on a colour, so read the top of the label again without cleaning
    let top = '', s = quick || findSupplier(suppliers(), { licence: label.licence, text: data.text })
    if (!s) { const c3 = document.createElement('canvas'); c3.width = canvas.width; c3.height = Math.round(canvas.height * .42); c3.getContext('2d').drawImage(canvas, 0, 0); top = (await within(30, getOcr().then(o => o.recognize(c3)))).data.text; if (id !== job) return; s = findSupplier(suppliers(), { text: top }) }
    S.cur = { ...S.cur, label, supplier: s || null, name: s?.name || nameIn(top) || nameIn(data.text), batch: label.batch }
    $('status').textContent = `Label read in ${((performance.now() - t0) / 1000).toFixed(1)} seconds.`
    show(); if (!quick) jump()
  } catch (e) { if (id === job) { $('status').textContent = 'The label couldn’t be read. ' + (e?.message || ''); if (!quick) { show(); jump() } } }
}
function preview(node) { $('view').replaceChildren(node); if (node.tagName !== 'SPAN') $('view').append(el('div', null, 'bar')) }
async function usePhoto(src) {
  try { stopCam(); const i = await picture(src); preview(i); await readCan(canvasOf(i, i.naturalWidth, i.naturalHeight, 2200)) } catch (e) { $('status').textContent = e.message }
  $('view').querySelector('.bar')?.remove()
}
$('pick').onclick = () => $('file').click()
$('file').onchange = $('camfile').onchange = e => { const f = e.target.files[0]; if (f && $('cam').open) $('cam').close(); if (f) usePhoto(URL.createObjectURL(f)); e.target.value = '' }
for (const b of brands) $('brands').append(el('button', [brandCan(b, tdsOf(b)), el('span', b.name)], 'chip bchip', { onclick: () => checkSupplier(b) }))

// ---- live camera: a full-screen viewfinder. It never opens the photo gallery; "Use a photo" does that.
let cam = null
const camSay = t => { $('cam-tip').textContent = t }
function stopCam() { if (cam) { cam.stream.getTracks().forEach(t => t.stop()); clearInterval(cam.timer); cam.v.remove(); cam = null } if ($('cam').open) $('cam').close() }
$('cam-x').onclick = stopCam; $('cam').addEventListener('close', () => { if (cam) stopCam() }); addEventListener('hashchange', stopCam); document.addEventListener('visibilitychange', () => { if (document.hidden && cam) stopCam() })
const camMode = m => { $('cam').dataset.mode = m; $('snap').disabled = m !== 'live' }
async function openCam() {
  if (cam) return
  if (!$('cam').open) $('cam').showModal(); camMode('wait'); camSay('Starting the camera…'); getBar().catch(() => { }); $('cam-h').textContent = ''
  if (!navigator.mediaDevices?.getUserMedia) return noCam('none')
  try { sessionStorage.setItem('cc-scan', Date.now()) } catch { }   // the Claude page reloads after you allow the camera; this picks up where you were
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } })
    if (!$('cam').open) { stream.getTracks().forEach(t => t.stop()); return }
    const v = document.createElement('video'); v.playsInline = v.muted = v.autoplay = true; v.setAttribute('playsinline', ''); v.srcObject = stream; $('cam-view').prepend(v); await v.play(); try { sessionStorage.removeItem('cc-scan') } catch { }
    const track = stream.getVideoTracks()[0], caps = track.getCapabilities?.() || {}; $('cam-torch').hidden = !caps.torch; let lit = false; $('cam-torch').onclick = () => { lit = !lit; track.applyConstraints({ advanced: [{ torch: lit }] }).catch(() => { }); $('cam-torch').setAttribute('aria-pressed', lit) }
    camMode('live'); camSay('Fit the label inside the frame, then press the button.'); getOcr().catch(() => { })
    cam = { stream, v, timer: setInterval(async () => { if (!cam || cam.busy || !v.videoWidth) return; cam.busy = true; const q = quality(canvasOf(v, v.videoWidth, v.videoHeight, 320)); camSay(q); $('cam').classList.toggle('good', q.startsWith('Good')); const k = await barcode(canvasOf(v, v.videoWidth, v.videoHeight, 1600)); if (!cam) return; cam.busy = false; if (k && findSupplier(suppliers(), { code: k })) $('snap').click() }, 300) }
  } catch (e) { stream?.getTracks().forEach(t => t.stop()); $('cam-view').querySelector('video')?.remove(); noCam(e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError' ? 'none' : 'refused') }
}
function noCam(why) {
  camMode('no'); $('cam-h').textContent = why === 'none' ? 'No camera found here' : 'The camera needs your permission'
  camSay(why === 'none' ? 'Open this page on your phone, or use your phone’s camera app.' : 'If you were just asked and pressed Allow, tap “Try again”. If you weren’t asked, allow the camera for this site in your browser’s settings. Inside the Claude phone app the live camera isn’t available, so use the camera app button.')
}
$('live').onclick = openCam; $('cam-again').onclick = openCam; $('cam-app').onclick = () => $('camfile').click()
$('snap').onclick = () => { if (!cam) return; const c = canvasOf(cam.v, cam.v.videoWidth, cam.v.videoHeight, 2200); $('cam').classList.add('shot'); setTimeout(() => { $('cam').classList.remove('shot'); stopCam(); preview(c); c.style.cssText = 'width:100%;height:100%;object-fit:cover'; replay($('view'), 'flash'); $('status').textContent = 'Reading the label…'; readCan(c).finally(() => $('view').querySelector('.bar')?.remove()) }, calmCam ? 0 : 260) }
const calmCam = matchMedia('(prefers-reduced-motion:reduce)').matches
// back from the permission reload: carry on into the camera, once
{ let at = 0; try { at = +sessionStorage.getItem('cc-scan') || 0; sessionStorage.removeItem('cc-scan') } catch { } if (at && Date.now() - at < 60000) setTimeout(openCam, 400) }
export const jump = () => { $('call').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }

// ---- the result
// a brand has many plants, so once the licence is known the readings belong to that plant
export const idOf = c => (isBrand(c.supplier?.id) && c.label?.licence?.length === 14 ? null : c.supplier?.id) || c.label?.licence || c.code || (c.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'unknown'
export const jarKey = c => idOf(c) + '|' + (c.batch || '')
const PART = { can: 'TDS', cl: 'Chlorine strips', hd: 'Hardness strips', drop: 'Dried drops', foam: 'Soap foam' }
const TEST = { can: ['Dip a TDS pen', '10 seconds', 'dip'], tap: ['Measure your own tap', '10 seconds', 'dip'], cl: ['Chlorine strips on both waters', '1 minute', 'strips'], hd: ['Hardness strips on both waters', '1 minute', 'strips'], drop: ['Dry a drop of each', 'about 1 hour', 't-drop'], foam: ['Shake each with soap', '2 minutes', 't-foam'] }
const cap = t => t[0].toUpperCase() + t.slice(1), pct = p => p > .99 ? 'over 99%' : p < .01 ? 'under 1%' : Math.round(p * 100) + '%'
export function show() {
  const cur = S.cur; if (!cur) return
  $('result').hidden = false
  const id = idOf(cur), v = judge(id, { batch: cur.batch, own: cur.own, ev: cur.ev }), { rows, pooled, tap, trend: tr } = v, own = cur.own != null
  const stamp = id + v.call + v.tier + v.value; const fresh = stamp !== show.last; for (const k of ['reasons', 'next', 'steps', 'checks', 'scale']) $(k).classList.toggle('pour', fresh)
  if (fresh) { show.last = stamp; $('call').classList.remove('go'); void $('call').offsetWidth } $('call').className = tone(v) + ' go'; $('who').textContent = [cur.supplier?.name || cur.name || 'Unknown supplier', cur.batch && 'batch ' + cur.batch].filter(Boolean).join(', ')
  $('bigw').replaceChildren(icon(v.call), callText(v))
  const why = { none: 'Nobody has added a reading for this can yet. Ask for a sample and dip a TDS pen.', few: `Only ${pooled.n} buyer${pooled.n === 1 ? ' has' : 's have'} measured it. The app waits for 3.`, lowtap: 'Tap water here is low in salts, so RO and tap look alike.', widetap: 'Your tap level is only an estimate. Measuring your own tap would help most.', between: 'The evidence fits more than one kind of water.' }[v.why]
  $('say').textContent = [why, v.odds && v.call === 'unsure' && `Best guess so far: ${leanText(v)}, ${pct(v.odds[v.lean])}.`, own && pooled.n >= 3 && Math.abs(cur.own - pooled.value) > Math.max(40, pooled.value * .6) && `Your reading is very different from the ${pooled.value} ppm other buyers got, so ask why.`].filter(Boolean).join(' ')
  $('turn').hidden = !['jump', 'climb'].includes(tr.kind) && !pooled.fake
  $('turn').textContent = [pooled.fake ? `${pooled.fake} readings arrived in one burst and look planted, so they’re ignored.` : '', tr.kind === 'jump' ? `This supplier’s cans went from about ${tr.from} to ${tr.to} ppm ${tr.days} days ago.` : tr.kind === 'climb' ? `This supplier’s cans have crept up from about ${tr.from} to ${tr.to} ppm in ${tr.days} days. A worn RO membrane is one possible reason.` : ''].filter(Boolean).join(' ')
  $('mixbar').hidden = !v.odds
  if (v.odds) { for (const k of ['ro', 'mix', 'tap']) $('o-' + k).style.flexGrow = Math.max(.004, v.odds[k]); $('odds').replaceChildren(...[['RO', 'ro'], ['Mixed', 'mix'], ['Tap', 'tap']].map(([t, k]) => el('span', `${t} ${pct(v.odds[k])}`, 'k-' + k))) }
  const pub = real.jar20.rows.find(r => r.brand === (cur.supplier?.name || cur.name)), br = brands.find(b => b.name === (cur.supplier?.name || cur.name)); $('pub').hidden = !pub && !br
  if (pub || br) $('pub').firstElementChild.replaceChildren(br ? brandCan(br, pub?.tds, true) : '', el('h2', `What’s on record for ${(br || pub).name || pub.brand}`), ...[br?.alert && el('p', [icon('warn'), el('span', [br.alert + ' ', ...br.alertSrcs.flatMap(([t, u], i) => [i ? ', ' : '', el('a', t, '', { href: u, target: '_blank', rel: 'noopener' })]), '. This is about the samples tested, not every jar.'])], 'alert'), pub && el('p', [`A Consumer Voice lab test of 20-litre jars, bought before March 2017, ${pub.tds ? `measured ${pub.tds} mg/L TDS` : 'gave no TDS figure for it'}. ${pub.germs === 'No failure reported' ? 'It reported no germ failure.' : pub.germs.replace('Failed:', 'It failed the germ test:') + '.'} `, el('a', 'Source', '', { href: real.jar20.src, target: '_blank', rel: 'noopener' })]), br?.claim && el('p', [br.claim + ' ', el('a', 'Source', '', { href: br.src, target: '_blank', rel: 'noopener' })]), br && offers(br.name).length && el('p', [`A 20-litre jar costs ${rupees(offers(br.name))}. `, ...offers(br.name).flatMap((o, i) => [i ? ', ' : '', el('a', `₹${o.price}, ${o.seller}`, '', { href: o.url, target: '_blank', rel: 'noopener' })]), '.']), pub && el('p', 'The lab test was a few jars, years ago. It can’t tell you about the can in front of you.', 'note')].filter(Boolean))
  const box = $('scale'); box.replaceChildren()
  if (v.value != null) {
    const all = [...pooled.rows, ...pooled.dropped].map(r => r.can), top = Math.max(tap.hi * 1.12, ...all.map(x => x * 1.08), v.value * 1.08), at = x => Math.min(97, Math.max(2, x / top * 100)), one = tap.lo === tap.hi
    const t = el('div', null, 't'), z = el('i'); t.setAttribute('role', 'img'); t.setAttribute('aria-label', `Can ${v.value} ppm, ${tapText(tap)} ppm`)
    z.style.left = at(one ? tap.lo * .95 : tap.lo) + '%'; z.style.right = 100 - at(one ? tap.lo * 1.05 : tap.hi) + '%'
    t.append(z, ...[...pooled.dropped.map(r => [r, 'd x']), ...pooled.rows.map(r => [r, 'd'])].map(([r, k]) => { const d = el('span', null, k); d.style.left = at(r.can) + '%'; return d }))
    if (own) { const d = el('span', null, 'd me'); d.style.left = at(cur.own) + '%'; t.append(d) }
    box.append(el('div', [el('span', [own ? 'Your reading ' : 'Buyers measured ', el('b', v.value + ' ppm'), own ? '' : ` (${pooled.n} buyer${pooled.n === 1 ? '' : 's'}${pooled.sameBatch ? ', this batch' : ''}, latest ${ago(pooled.latest)})`]), el('span', [cap(tapText(tap)) + ' ppm'])], 'ax'), t)
  }
  // why, and what to do next
  const rs = v.odds ? reasons(verdict, v.ev) : [], nt = v.call === 'unsure' || v.tier === 'likely' ? nextTest(v.ev).filter(t => t.cut >= .04).slice(0, 3) : []
  $('whybar').hidden = !rs.length && !nt.length; $('w-why').hidden = !rs.length
  $('reasons').replaceChildren(...rs.map(r => { const bar = el('i', null, r.push >= 0 ? 'ro' : 'tap'), w = Math.min(50, Math.abs(r.push) * 50); bar.style.width = w + '%'; bar.style.left = (r.push >= 0 ? 50 - w : 50) + '%'; return el('li', [el('b', PART[r.name]), el('div', [bar], 'lever'), el('span', Math.abs(r.push) < .03 ? 'no effect' : r.push > 0 ? 'towards RO' : 'towards tap', 'note')]) }))
  $('w-next').hidden = !nt.length && v.call === 'unsure' ? false : !nt.length
  $('next').replaceChildren(...(nt.length ? nt.map((t, i) => el('li', [el('button', [el('b', TEST[t.test][0]), el('span', `${TEST[t.test][1]}, cuts the doubt by about ${Math.round(t.cut * 100)}%`, 'note')], i ? 'alt' : '', { onclick: () => jumpTo(TEST[t.test][2].startsWith('t-') ? '#tests' : '#check', TEST[t.test][2]) })])) : [el('li', 'No quick home test would change this much. Ask for the supplier’s latest lab report.')]))
  const L = cur.label ? { ...cur.label, batch: cur.batch } : null, checks = L ? labelChecks(L, rows) : [['warn', 'Label not read yet', 'Scan it, or type the details below.']]
  $('checks').replaceChildren(...checks.map(([k, h, n]) => el('li', [icon(k), el('div', [el('b', h), n && el('span', n, 'note')])], k)))
  const bad = checks.filter(c => c[0] === 'bad').length, warn = checks.filter(c => c[0] === 'warn').length, jar = store.prefs.jars?.[jarKey(cur)], vial = store.vial(), germ = vial && vial.supplier === id && vial.batch === (cur.batch || '') ? vial : null
  const bj = pooled.n ? judge(id, { batch: cur.batch }) : null, mark = { ro: 'ok', tap: 'bad', mix: 'warn', unsure: 'warn' }
  const steps = [
    ['Label', !L ? 'todo' : bad ? 'bad' : warn ? 'warn' : 'ok', !L ? 'Not read yet' : bad ? `${bad} contradiction${bad > 1 ? 's' : ''}` : warn ? `${warn} to look at` : 'Nothing odd', '#check', 'label'],
    ['Buyers', bj ? mark[bj.call] : 'todo', pooled.n ? `${pooled.n} reading${pooled.n > 1 ? 's' : ''}` : 'None yet', '#shops', 'shops'],
    ['Your tests', own || v.ev && Object.keys(cur.ev || {}).length ? mark[v.call] : 'todo', own ? cur.own + ' ppm' : Object.keys(cur.ev || {}).length ? 'Strips or drops' : 'About 10 seconds', '#check', 'dip'],
    ['Seal and jar', !jar ? 'todo' : jar.length ? 'bad' : 'ok', !jar ? 'About 1 minute' : jar.length ? `${jar.length} problem${jar.length > 1 ? 's' : ''}` : 'Nothing wrong seen', '#tests', 'jar'],
    ['Germs', germ?.result === 'black' ? 'bad' : germ?.result ? 'warn' : 'todo', germ?.result === 'black' ? 'Vial went black' : germ?.result ? 'No black, not proof' : germ ? 'Vial is running' : 'A day or more', '#tests', 'vial']]
  $('steps').replaceChildren(...steps.map(([h, k, n, tab, to]) => el('li', [el('button', [icon(k), el('b', h), el('span', n)], '', { onclick: () => jumpTo(tab, to) })], k)))
  $('look').replaceChildren(el('a', 'Look the licence up on the government site', '', { href: 'https://foscos.fssai.gov.in/', target: '_blank', rel: 'noopener' })); $('b-hist').hidden = !rows.length
  $('f-name').value = cur.name || ''; $('f-lic').value = cur.label?.licence || cur.supplier?.licence || ''; $('f-batch').value = cur.batch || ''
}
export function addEvidence(more) { if (!S.cur) return false; S.cur.ev = { ...S.cur.ev, ...more }; show(); return true }
export function jumpTo(tab, to) {
  const el2 = { label: 'checks', jar: 't-jar', vial: 't-vial' }[to] || to; if (to === 'shops') return openShop(idOf(S.cur))
  if (location.hash !== tab) go(tab.slice(1)); setTimeout(() => { const t = $(el2); if (!t) return; if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ block: 'start', behavior: 'instant' }) }, 60)
}
export function openShop(id) { S.openShop = id; go('shops'); changed() }
export function checkSupplier(s, batch) { S.cur = { supplier: s, name: s.name, label: null, batch: batch ?? s.batch ?? undefined }; go('check'); show(); setTimeout(jump, 60) }
$('b-shop').onclick = () => shopCard(idOf(S.cur), S.cur.batch, S.cur.own)
$('b-hist').onclick = () => openShop(idOf(S.cur))
$('b-comp').onclick = () => complaint(idOf(S.cur), S.cur.supplier?.name || S.cur.name, S.cur.batch, S.cur.label || { licence: S.cur.supplier?.licence })
$('find').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (!q) return; const s = known.find(b => b.name.toLowerCase() === q.toLowerCase()) || findSupplier(suppliers(), { text: q, licence: q.replace(/\D/g, '') }); if (s) checkSupplier(s); else { S.cur = { supplier: null, name: q, label: null }; show(); jump() } $('q').value = '' }
const names = () => $('names').replaceChildren(...[...new Set([...suppliers(), ...known].map(s => s.name))].sort(byName).map(n => new Option(n))); (globalThis.requestIdleCallback || setTimeout)(names)
$('f-save').onclick = () => {
  const lic = $('f-lic').value.replace(/\D/g, ''), name = $('f-name').value.trim()
  S.cur.label = { ...(S.cur.label || {}), licence: lic || undefined }; S.cur.batch = $('f-batch').value.trim().toUpperCase() || undefined; S.cur.name = name
  S.cur.supplier = findSupplier(suppliers(), { licence: lic, code: S.cur.code, text: name }); show(); jump()
}

// ---- measuring: the meter photo
$('dip').append($('dip-t').content)
const F = { x: .2, y: .3, w: .5 }; let mimg = null, meter = []
const stageH = () => mimg.naturalHeight / mimg.naturalWidth
function crop(x, y, w) { // fractions of the picture's width -> 32x96 brightness values
  const W = mimg.naturalWidth, c = crop.c ??= document.createElement('canvas'); c.width = 384; c.height = 128
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(mimg, x * W, y * W, w * W, w * W / 3, 0, 0, 384, 128)
  const d = g.getImageData(0, 0, 384, 128).data, o = new Float32Array(3072)
  for (let i = 0; i < 128; i++) for (let j = 0; j < 384; j++) { const p = (i * 384 + j) * 4; o[(i >> 2) * 96 + (j >> 2)] += (d[p] * .299 + d[p + 1] * .587 + d[p + 2] * .114) / 16 }
  return o
}
function place() { const f = $('frame').style, H = stageH(); f.left = F.x * 100 + '%'; f.top = F.y / H * 100 + '%'; f.width = F.w * 100 + '%'; f.height = F.w / 3 / H * 100 + '%' }
const pens = () => { setPen($('p-can'), $('r-can').value.trim()); setPen($('p-tap'), $('r-tap').value.trim()) }
function readFrame() {
  const looks = [[0, 0, 1], [-.03, 0, 1], [.03, 0, 1], [0, -.015, 1.06], [0, .012, .95]].map(([x, y, z]) => crop(F.x + F.w * (x + (1 - z) / 2), Math.max(0, F.y + F.w * (y + (1 - z) / 6)), F.w * z)), r = readMeter(meter, looks), n = $('m-note')
  if (r.value != null && r.sure >= .9) { $('r-can').value = r.value; n.textContent = `The network reads ${r.value}. Check it matches the screen.` }
  else if (r.value != null && r.sure > .4) { $('r-can').value = r.value; n.textContent = `Maybe ${r.value}. Move the yellow frame tightly around the digits, or type the number.` }
  else n.textContent = 'No clear number. Move the yellow frame around the digits, or type the number.'
  return r
}
// Slide the network over the picture, then look closely around the best spots. The number most windows agree on wins.
async function findDigits() {
  const H = stageH(), votes = new Map(), hits = []
  const look = (x, y, w, nets) => {
    x = Math.max(0, Math.min(1 - w, x)); y = Math.max(0, Math.min(H - w / 3, y)); if (w > 1 || w / 3 > H) return
    const r = readMeter(nets, [crop(x, y, w)]); if (r.value == null || r.sure < .6) return
    const k = String(r.value), v = votes.get(k) || { value: r.value, n: 0, s: 0, best: 0 }, s = r.sure ** 3 * k.length
    v.n += r.sure > .9; v.s += s; if (r.sure > v.best) { v.best = r.sure; v.f = { x, y, w } } votes.set(k, v); hits.push({ x, y, w, s })
  }
  for (const w of [.24, .32, .42, .55, .72, .95]) { for (let y = 0; y <= H - w / 3 + 1e-6; y += w / 10) for (let x = 0; x <= 1 - w + 1e-6; x += w / 5) look(x, y, w, [meter[0]]); await new Promise(requestAnimationFrame) }
  for (const h of hits.sort((a, b) => b.s - a.s).slice(0, 5)) { for (const z of [.88, 1, 1.13]) for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) look(h.x + h.w * (i * .07 + (1 - z) / 2), h.y + h.w * (j * .035 + (1 - z) / 6), h.w * z, meter); await new Promise(requestAnimationFrame) }
  const [top, next] = [...votes.values()].sort((a, b) => b.s - a.s); if (!top) return null
  Object.assign(F, top.f); return { value: top.value, clear: top.n >= 4 && top.s > 1.5 * (next?.s || 0) }
}
async function useMeter(src) {
  try {
    [mimg, meter] = await Promise.all([picture(src), loadMeters()]); $('m-img').src = src; $('stage').hidden = false; $('m-note').textContent = 'Finding the digits…'; $('r-can').value = ''
    const H = stageH(); Object.assign(F, { w: Math.min(.6, H * 2.4), x: .2 }); F.y = Math.max(0, (H - F.w / 3) / 2); place(); const hit = await findDigits(); place()
    if (hit) { $('r-can').value = hit.value; $('m-note').textContent = hit.clear ? `The network reads ${hit.value}. Check it matches the screen.` : `Maybe ${hit.value}. Check it, move the yellow frame, or type the number.` } else readFrame()
    pens()
  } catch (e) { $('m-note').textContent = e.message }
}
$('m-pick').onclick = () => { loadMeters().catch(() => { }); $('m-file').click() }
$('m-file').onchange = e => { const f = e.target.files[0]; if (f) useMeter(URL.createObjectURL(f)); e.target.value = '' }
let drag = null
$('frame').onpointerdown = e => { const b = $('frame').getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, F: { ...F }, size: b.right - e.clientX < 24 && b.bottom - e.clientY < 24 }; $('frame').setPointerCapture(e.pointerId); e.preventDefault() }
$('frame').onpointermove = e => {
  if (!drag) return; const W = $('stage').clientWidth, H = stageH(), dx = (e.clientX - drag.x) / W, dy = (e.clientY - drag.y) / W
  if (drag.size) F.w = Math.max(.08, Math.min(1 - F.x, (H - F.y) * 3, drag.F.w + dx)); else { F.x = Math.max(0, Math.min(1 - F.w, drag.F.x + dx)); F.y = Math.max(0, Math.min(H - F.w / 3, drag.F.y + dy)) }
  place()
}
$('frame').onpointerup = $('frame').onpointercancel = () => { if (drag) { drag = null; readFrame(); pens() } }
const num = id => { const s = $(id).value.trim(); return /^\d{1,4}$/.test(s) ? +s : null }
function takeTap() { const t = num('r-tap'); if (t) { (store.prefs.taps ??= {})[city().id] = t; store.savePrefs() } return t }
for (const k of ['r-can', 'r-tap']) $(k).addEventListener('input', pens)
$('r-use').onclick = () => { const v = num('r-can'); if (v == null) { $('r-note').textContent = 'Enter the can’s reading first, as a whole number.'; return } takeTap(); S.cur.own = v; $('r-note').textContent = ''; show(); jump() }
$('r-save').onclick = async () => {
  const v = num('r-can'); if (v == null) { $('r-note').textContent = 'Enter the can’s reading first, as a whole number.'; return }
  const tap = takeTap(), id = idOf(S.cur), name = S.cur.supplier?.name || S.cur.name || 'Unknown supplier'
  if (!S.cur.supplier && id === 'unknown') { $('r-note').textContent = 'Scan the label or type the supplier’s name first, so others can find this reading.'; return }
  if (!S.cur.supplier || isBrand(S.cur.supplier.id) && id !== S.cur.supplier.id) { S.cur.supplier = { id, name, licence: S.cur.label?.licence, code: S.cur.code, city: city().id }; store.remember(S.cur.supplier) }
  try { await store.add({ supplier: id, name, licence: S.cur.label?.licence, code: S.cur.code, batch: S.cur.batch, packed: S.cur.label?.packed, can: v, tap, city: city().id, state: city().state, shop: S.shop?.id, at: Date.now(), by: store.me }); if (store.shared) net = await store.load(); $('r-note').textContent = store.shared ? 'Added. The next buyer will see it.' : 'Saved on this phone. Turn on sharing (see the README) so other buyers can see it.' } catch (e) { $('r-note').textContent = e.message }
  S.cur.own = undefined; changed(); show()
}

$('pens').append(el('figure', [Object.assign(pen('a', ['#a9dcf8', '#6fbdec']), { id: 'p-can' })]), el('figure', [Object.assign(pen('b', ['#c9dcc9', '#9fc0b4']), { id: 'p-tap' })]))
if (store.prefs.taps?.[city().id]) $('r-tap').value = store.prefs.taps[city().id]
pens(); for (const [k, list] of [['cc', ['None', 'A trace', 'Clear colour']], ['tc', ['None', 'A trace', 'Clear colour']], ['ch', ['0', '25', '50', '120', '250', '425 or more']], ['th', ['0', '25', '50', '120', '250', '425 or more']]]) $('e-' + k).append(new Option('Not tested', ''), ...list.map((t, i) => new Option(t, i)))
$('e-use').onclick = () => { const e = {}; for (const k of ['cc', 'tc', 'ch', 'th']) if ($('e-' + k).value !== '') e[k] = +$('e-' + k).value; const cl = e.cc != null && e.tc != null, hd = e.ch != null && e.th != null; if (!cl && !hd) { $('e-note').textContent = 'Test both waters with the same kind of strip, then choose both results.'; return } $('e-note').textContent = ''; if (!cl) { delete e.cc; delete e.tc } if (!hd) { delete e.ch; delete e.th } S.cur.ev = { ...S.cur.ev, cc: undefined, tc: undefined, ch: undefined, th: undefined, ...e }; for (const k in S.cur.ev) if (S.cur.ev[k] === undefined) delete S.cur.ev[k]; show(); jump() }
onChange(() => { names(); $('r-tap').value = store.prefs.taps?.[city().id] || ''; pens(); show() })
