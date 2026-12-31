// The camera lab: a live finder for bits floating in the water, and a colour reader for test strips.
import { $, el, icon, json, picture, canvasOf, S } from '../core.js'
import { tracker, setNet } from '../lib/specks.js'
import { sample, match } from '../lib/strip.js'
import { calm, replay, count } from '../lib/motion.js'
const verdict = (id, kind, head, text) => { $(id).replaceChildren(icon(kind), el('div', [el('b', head), el('span', text)])); $(id).className = 'verdict ' + kind }
let net = null; const ready = () => net ??= json('models/specks.json').then(setNet)

// 1. Floating bits
const cv = $('sp-c'), g = cv.getContext('2d'), SECS = 10; let run = null
const small = document.createElement('canvas'), sg = small.getContext('2d', { willReadFrequently: true })
function stop() { if (!run) return; run.on = false; run.stream?.getTracks().forEach(t => t.stop()); if (run.url) URL.revokeObjectURL(run.url); run = null; $('sp-go').hidden = $('sp-file-b').hidden = false; $('sp-stop').hidden = true; $('sp-stage').classList.remove('live') }
async function begin(video, extra) {
  await ready(); const v = document.createElement('video'); v.playsInline = v.muted = true; v.setAttribute('playsinline', ''); Object.assign(v, video); await v.play()
  if (!v.videoWidth) await new Promise(r => { v.onloadedmetadata = r }); const W = 160, H = Math.round(Math.min(284, Math.max(90, W * v.videoHeight / v.videoWidth))); small.width = W; small.height = H; const k = Math.min(720 / v.videoWidth, 1); cv.width = v.videoWidth * k; cv.height = v.videoHeight * k; cv.style.aspectRatio = `${v.videoWidth}/${v.videoHeight}`
  const me = run = { on: true, v, t: tracker(W, H), last: 0, time: 0, got: new Map(), ...extra }; $('sp-stage').hidden = false; $('sp-stage').classList.add('live'); $('sp-go').hidden = $('sp-file-b').hidden = true; $('sp-stop').hidden = false; $('sp-say').className = ''; $('sp-say').replaceChildren(); $('sp-stage').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
  const grey = new Float32Array(W * H), trail = { bit: '#ff5a4d', bubble: '#4db8ff' }
  const frame = now => {
    if (!me.on) return; const at = v.currentTime
    if (at !== me.last) {
      const dt = Math.min(.12, Math.max(.008, me.last ? at - me.last : .04)); me.last = at; sg.drawImage(v, 0, 0, W, H); const d = sg.getImageData(0, 0, W, H).data; let lum = 0; for (let i = 0; i < grey.length; i++) { grey[i] = d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114; lum += grey[i] } lum /= grey.length
      const r = me.t.step(grey, dt); g.drawImage(v, 0, 0, cv.width, cv.height); const q = cv.height; let bits = 0, bub = 0
      if (r.warm && !r.shaky && lum < 135) me.time += dt
      for (const t of r.tracks) { if (!trail[t.kind] || t.miss > 2) continue; g.strokeStyle = g.fillStyle = trail[t.kind]; g.lineWidth = Math.max(2, q / 260); g.globalAlpha = .75; g.beginPath(); t.path.forEach((p, i) => i ? g.lineTo(p[0] * q, p[1] * q) : g.moveTo(p[0] * q, p[1] * q)); g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(t.x * q, t.y * q, Math.max(9, Math.sqrt(t.a) * q / H * 1.5), 0, 7); g.stroke(); const e = me.got.get(t.id) || {}; if (t.hit) { e[t.kind] = (e[t.kind] || 0) + 1; me.got.set(t.id, e) } if (e[t.kind] >= 8) t.kind === 'bit' ? bits++ : bub++ }
      me.bits = Math.max(me.bits || 0, bits); me.bub = Math.max(me.bub || 0, bub); $('sp-bits').textContent = me.bits; $('sp-bub').textContent = me.bub
      $('sp-tip').textContent = lum > 135 ? 'Too bright. Put something dark behind the water.' : r.shaky ? 'Hold the phone still, or lean it on something.' : !r.warm ? 'Learning what stays still…' : `Watching. ${Math.max(0, Math.ceil(SECS - me.time))} seconds to go.`
      $('sp-stage').style.setProperty('--done', Math.min(1, me.time / SECS)); if (me.time >= SECS || v.ended) return finish(me)
    } else if (v.ended) return finish(me)
    requestAnimationFrame(frame)
  }; requestAnimationFrame(frame)
}
function finish(m) {
  const { bits = 0, bub = 0, time } = m; stop(); $('sp-tip').textContent = ''
  if (time < 3) verdict('sp-say', 'unsure', 'Not enough to go on', 'It needs a steady view of a few seconds, with a dark background and light from the side. Try again.')
  else if (bits >= 2) verdict('sp-say', 'tap', `At least ${bits} bits moving in the water`, `${bub ? `It saw bubbles too, and left them out. ` : ''}Let the can stand for ten minutes and look again. India’s standard says packaged water must be clear, with no floating bits. If they’re still there, don’t buy it.`)
  else if (bits === 1) verdict('sp-say', 'unsure', 'One possible bit', 'It could be dust on the glass or a slow bubble. Wipe the outside and try once more.')
  else verdict('sp-say', 'ro', 'No floating bits seen', `${bub ? `The moving dots looked like bubbles. ` : ''}That’s what the standard asks for. It says nothing about RO, salts or germs, which a camera can’t see.`)
  replay($('sp-say'), 'swapin')
}
$('sp-go').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia) { $('sp-tip').textContent = 'The live camera isn’t available here. Record a 10-second video and use the other button.'; return }
  $('sp-tip').textContent = 'Starting the camera…'; let stream
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, frameRate: { ideal: 30 } } }); const tr = stream.getVideoTracks()[0]; try { await tr.applyConstraints({ advanced: [{ torch: true }] }) } catch { } await begin({ srcObject: stream }, { stream }) } catch { stream?.getTracks().forEach(t => t.stop()); stop(); $('sp-tip').textContent = 'The camera needs your permission. If you just allowed it, press the button again. In the Claude phone app, use a 10-second video instead.' }
}
$('sp-file-b').onclick = () => $('sp-file').click(); $('sp-stop').onclick = () => { stop(); $('sp-tip').textContent = '' }
$('sp-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const url = URL.createObjectURL(f); $('sp-tip').textContent = 'Opening the video…'; try { await begin({ src: url }, { url }) } catch { stop(); $('sp-tip').textContent = 'This browser can’t play that video. Try the live camera.' } }
addEventListener('hashchange', stop); document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })

// 2. Strip colours
let pts = [], shot = null; const sc = $('st-c'), sx = sc.getContext('2d', { willReadFrequently: true }), rgb = c => `rgb(${c.map(Math.round).join()})`
const VALUES = { h: ['0', '25', '50', '120', '250', '425 or more'], c: ['None', 'A trace', 'Clear colour'] }
function paint(hi) { if (!shot) return; sx.drawImage(shot, 0, 0); const r = sc.width / 34; pts.forEach((p, i) => { sx.lineWidth = r / 4; sx.strokeStyle = '#fff'; sx.beginPath(); sx.arc(p.x, p.y, r, 0, 7); sx.stroke(); sx.strokeStyle = i ? '#0a63f0' : '#ff3b30'; sx.beginPath(); sx.arc(p.x, p.y, r * 1.25, 0, 7); sx.stroke(); if (i) { sx.fillStyle = '#0a63f0'; sx.beginPath(); sx.arc(p.x, p.y - r * 2.2, r * .95, 0, 7); sx.fill(); sx.fillStyle = '#fff'; sx.font = `700 ${r * 1.15}px "Can Inter",sans-serif`; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText(i, p.x, p.y - r * 2.15) } if (hi === i) { sx.strokeStyle = '#ffc233'; sx.lineWidth = r / 2; sx.beginPath(); sx.arc(p.x, p.y, r * 1.75, 0, 7); sx.stroke() } }) }
function guide() { $('st-tip').textContent = !shot ? '' : !pts.length ? 'Tap the coloured pad on your strip.' : pts.length < 3 ? 'Now tap the printed chart colours for that test, one by one, lowest first.' : 'Tap the next chart colour, or compare now.'; $('st-undo').hidden = !pts.length; $('st-do').hidden = pts.length < 3; $('st-sw').replaceChildren(...pts.map((p, i) => { const e = el('span', i ? String(i) : 'Pad'); e.style.background = rgb(p.c); e.style.color = p.c[0] * .3 + p.c[1] * .59 + p.c[2] * .11 > 140 ? '#0a0f1c' : '#fff'; return e })) }
$('st-pick').onclick = () => $('st-file').click()
$('st-file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const i = await picture(URL.createObjectURL(f)), c = canvasOf(i, i.naturalWidth, i.naturalHeight, 1100); shot = c; sc.width = c.width; sc.height = c.height; pts = []; $('st-stage').hidden = false; $('st-say').className = ''; $('st-say').replaceChildren(); $('st-res').hidden = true; paint(); guide() } catch (x) { $('st-tip').textContent = x.message } }
sc.onpointerdown = e => { if (!shot || pts.length > 9) return; const r = sc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * sc.width, y = (e.clientY - r.top) / r.height * sc.height; paint.off = shot.getContext('2d', { willReadFrequently: true }); pts.push({ x, y, c: sample(paint.off, x, y, Math.max(3, sc.width / 110 | 0)) }); paint(); guide() }
$('st-undo').onclick = () => { pts.pop(); paint(); guide() }
$('st-do').onclick = () => {
  const m = match(pts[0].c, pts.slice(1).map(p => p.c)), top = Math.max(...m.odds); paint(m.best + 1)
  $('st-bars').replaceChildren(...pts.slice(1).map((p, i) => { const b = el('i'); b.style.background = rgb(p.c); b.style.height = Math.max(4, m.odds[i] / top * 100) + '%'; b.style.setProperty('--i', i); return el('div', [el('div', [b]), el('b', String(i + 1)), el('span', Math.round(m.odds[i] * 100) + '%', 'note')], i === m.best ? 'on' : '') })); $('st-res').hidden = false
  if (m.call === 'none') verdict('st-say', 'unsure', 'No colour is close', 'Check that you tapped the right row of the chart, and that the photo has no glare or shadow.')
  else if (m.call === 'between') verdict('st-say', 'unsure', `Between colours ${Math.min(m.best, m.next) + 1} and ${Math.max(m.best, m.next) + 1}`, 'They look almost the same distance away. Take the higher one to be careful, or use a fresh strip.')
  else verdict('st-say', 'ro', `Closest to colour ${m.best + 1}`, 'Read the number printed beside that colour, then add it below.')
  $('st-add').hidden = m.call === 'none'
}
const fill = () => $('st-val').replaceChildren(...VALUES[$('st-kind').value].map((t, i) => new Option(t, i))); $('st-kind').onchange = fill; fill()
$('st-use').onclick = () => { const k = $('st-kind').value, id = 'e-' + ($('st-who').value === 'can' ? 'c' : 't') + (k === 'h' ? 'h' : 'c'); if (!$(id)) { $('st-note').textContent = 'Scan a can or choose a brand first, then add this.'; return } $(id).value = $('st-val').value; $(id).dispatchEvent(new Event('change')); $('st-note').textContent = `Added. ${$('st-who').value === 'can' ? 'Now do the same for your tap water' : 'If the can’s result is in too, open the Check tab and press “Use the strip results”'}.` }
