import { $, el, icon, S, store, picture, canvasOf, changed, suppliers } from '../core.js'
import { drops, vial } from '../lib/look.js'
import { idOf, jarKey, show, addEvidence } from './check.js'
const photo = (btn, input, f) => {
  $(btn).onclick = () => $(input).click(); $(input).onchange = e => { const x = e.target.files[0]; if (x) f(URL.createObjectURL(x)); e.target.value = '' }
}
const say = (id, kind, head, text) => $(id).replaceChildren(icon(kind), el('div', [el('b', head), el('span', text)])) || ($(id).className = 'verdict ' + kind)
const forCan = () => S.cur ? `Results are kept with ${S.cur.supplier?.name || S.cur.name || 'the can'} you’re checking.` : 'Scan a can first to keep the result with it.'

// 1 dried drops
photo('d-pick', 'd-file', async src => {
  try {
    const i = await picture(src), r = drops(canvasOf(i, i.naturalWidth, i.naturalHeight, 900)); $('d-img').src = src; $('d-shot').hidden = false
    if (r.call !== 'faint') addEvidence({ drop: Math.min(5, Math.max(.005, r.ratio)) })
    const pc = Math.min(999, Math.round(r.ratio * 100))
    if (r.call === 'faint') say('d-say', 'unsure', 'Can’t tell', 'The tap drop left almost nothing. Your tap water may be low in salts, or the photo isn’t sharp enough.')
    else if (r.call === 'less') say('d-say', 'ro', 'Much less residue than tap', `The can’s drop left about ${pc}% of the residue of the tap drop. That fits RO water.`)
    else if (r.call === 'same') say('d-say', 'tap', 'About as much residue as tap', `The can’s drop left about ${pc}% of the tap drop’s residue. RO water should leave far less. Check with a TDS meter.`)
    else say('d-say', 'unsure', 'In between', `The can’s drop left about ${pc}% of the tap drop’s residue. It could be RO mixed with tap water.`)
  } catch (e) { say('d-say', 'unsure', 'Couldn’t read it', e.message) }
})

// 2 germ vial: timer kept on this phone
const TEMPS = [['30–35 °C, hot', 24], ['25–30 °C, warm', 36], ['20–25 °C, mild', 48], ['15–20 °C, cool', 60]]
$('v-temp').append(...TEMPS.map(([t, h]) => new Option(`${t}: ${h} hours`, h)))
let tick
function drawVial() {
  const v = store.vial(); clearInterval(tick); $('v-start').hidden = !!v; $('v-run').hidden = !v; if (!v) return
  const put = () => {
    const h = (Date.now() - v.at) / 36e5, left = v.hours - h; $('v-bar').style.width = Math.min(100, h / v.hours * 100) + '%'
    $('v-left').textContent = v.result ? 'Checked. Start a new one when you open the next can.' : left <= 0 ? 'Time’s up. Take the photo now.' : `${left >= 1 ? Math.floor(left) + ' h ' : ''}${Math.floor(left % 1 * 60)} min left. If it turns black sooner, that already counts.`
  }
  $('v-for').textContent = v.name ? `Vial for ${v.name}${v.batch ? ', batch ' + v.batch : ''}` : 'Vial running'; put(); tick = setInterval(put, 3e4)
}
$('v-go').onclick = () => { store.setVial({ at: Date.now(), hours: +$('v-temp').value, supplier: S.cur ? idOf(S.cur) : '', name: S.cur?.supplier?.name || S.cur?.name || '', batch: S.cur?.batch || '' }); $('v-say').replaceChildren(); drawVial(); show() }
$('v-new').onclick = () => { store.setVial(null); $('v-say').replaceChildren(); $('v-say').className = ''; $('v-shot').hidden = true; drawVial(); show() }
photo('v-pick', 'v-file', async src => {
  try {
    const i = await picture(src), r = vial(canvasOf(i, i.naturalWidth, i.naturalHeight, 700)), v = store.vial(); $('v-img').src = src; $('v-shot').hidden = false
    const early = v && !v.result && Date.now() - v.at < v.hours * 36e5
    if (r.call === 'black') say('v-say', 'tap', 'Black: likely contaminated', 'Don’t drink from this can. Boil the water or switch supplier, tell the shop, and ask for a lab test to confirm.')
    else if (r.call === 'notblack') say('v-say', 'unsure', early ? 'Not black yet' : 'No black seen. This is not a pass', early ? 'Keep waiting until the timer ends.' : 'The vial can miss contaminated water, above all when there are few germs. Only a lab test can clear it.')
    else say('v-say', 'unsure', r.call === 'dim' ? 'Photo too dark' : 'Partly dark', r.call === 'dim' ? 'Put the vial against white paper in good light and try again.' : 'Wait a few more hours, then take another photo against white paper.')
    if (v && (r.call === 'black' || (r.call === 'notblack' && !early))) { store.setVial({ ...v, result: r.call }); drawVial(); show() }
  } catch (e) { say('v-say', 'unsure', 'Couldn’t read it', e.message) }
})
drawVial()

// 3 seal and jar
const JAR = [['Seal band is broken or loose', 'Turn the cap. The band should be tight and in one piece.'], ['Cap and label don’t match', 'Compare the brand on both. A mismatch can mean a refilled jar.'], ['Label is missing, torn or a photocopy', 'Look for blurred print and glue marks from an older label.'], ['Jar badly scratched inside', 'Scratches give germs a place to hide from washing.'], ['Green film or slime', 'Hold the jar against the light and check the neck and base.'], ['Bits floating in the water', 'Tip the jar slowly and watch it settle.'], ['Smell from the jar or cap', 'Check as soon as the shop opens a sample, or at home.']]
$('j-list').append(...JAR.map(([h, n], i) => el('li', [el('label', [el('input', null, '', { type: 'checkbox', id: 'j' + i }), el('span', [el('b', h), el('span', n, 'note')])])])))
$('j-save').onclick = () => {
  const bad = JAR.filter((_, i) => $('j' + i).checked).map(j => j[0])
  if (S.cur) { (store.prefs.jars ??= {})[jarKey(S.cur)] = bad; store.savePrefs(); bad.forEach(what => store.addReport({ supplier: idOf(S.cur), what, at: Date.now() })); changed() }
  bad.length ? say('j-say', 'tap', `${bad.length} problem${bad.length > 1 ? 's' : ''}: ask for another can`, bad.join('. ') + '.') : say('j-say', 'ro', 'Nothing wrong seen', 'The outside looks fine. That says nothing about germs or RO.')
  JAR.forEach((_, i) => $('j' + i).checked = false)
}
// 4 soap foam
$('f-tell').onclick = () => { const k = document.querySelector('input[name=foam]:checked')?.value; if (!k) return say('f-say', 'unsure', 'Pick what you saw', 'Choose one of the three answers first.')
  addEvidence({ foam: { can: 1, same: 0, tap: -1 }[k] })
  k === 'can' ? say('f-say', 'ro', 'Fits RO water', 'Soft water foams more, and RO makes water soft. It’s a rough sign only.') : k === 'same' ? say('f-say', 'unsure', 'A reason to look closer', 'If your tap water is hard, RO water should foam clearly more. If your tap water is soft, this test can’t help.') : say('f-say', 'tap', 'The can’s water seems harder than tap', 'That isn’t what RO water does. Repeat it, then use a TDS meter.') }
// 5 random can
$('p-go').onclick = () => { const n = Math.floor(+$('p-n').value), k = Math.floor(+$('p-k').value); if (!(n >= 1 && n <= 999 && k >= 1 && k <= n)) return say('p-say', 'unsure', 'Check the numbers', 'Enter 1 to 999 cans, and don’t pick more than were delivered.')
  const a = Array.from({ length: n }, (_, i) => i + 1); for (let i = 0; i < k; i++) { const r = crypto.getRandomValues(new Uint32Array(1))[0], j = i + r % (n - i);[a[i], a[j]] = [a[j], a[i]] }
  say('p-say', 'ok', `Test can${k > 1 ? 's' : ''} ${a.slice(0, k).sort((x, y) => x - y).join(', ')}`, 'Count from the first can unloaded. Pick only after the delivery arrives, so nobody can prepare one.') }
const note = () => { for (const n of document.querySelectorAll('.forcan')) n.textContent = forCan() }; note(); addEventListener('hashchange', note)
