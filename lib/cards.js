// Two cards that turn a result into action: something to show the shopkeeper, and a factual complaint.
import { $, el, S, judge, tapText, where, reportsFor } from '../core.js'
const T = {
  English: { test: v => `Please test a sample from this batch in front of me with a TDS meter.${v ? ` Buyers measured about ${v.value} ppm. Tap water here is about ${v.tap}.` : ''}`, report: () => 'Please show me the latest lab report for this supplier, with the date and batch number.', other: () => 'This can has a problem. Please give me another one with an unbroken seal and a clear date.' },
  'हिन्दी': { test: v => `कृपया मेरे सामने इस बैच के पानी का TDS मीटर से टेस्ट कर दीजिए।${v ? ` ग्राहकों ने लगभग ${v.value} ppm नापा है। यहाँ नल का पानी लगभग ${v.tap} है।` : ''}`, report: () => 'कृपया इस सप्लायर की नई लैब रिपोर्ट दिखाइए, जिसमें तारीख और बैच नंबर हो।', other: () => 'इस कैन में दिक्कत है। कृपया दूसरा कैन दीजिए, जिसकी सील सही हो और तारीख साफ़ दिखे।' },
  'मराठी': { test: v => `कृपया माझ्यासमोर या बॅचच्या पाण्याची TDS मीटरने तपासणी करा.${v ? ` ग्राहकांनी सुमारे ${v.value} ppm मोजले आहे. इथल्या नळाचे पाणी सुमारे ${v.tap} आहे.` : ''}`, report: () => 'कृपया या पुरवठादाराचा नवीन लॅब रिपोर्ट दाखवा, ज्यावर तारीख आणि बॅच नंबर असेल.', other: () => 'या कॅनमध्ये अडचण आहे. कृपया सील नीट असलेला आणि तारीख स्पष्ट दिसणारा दुसरा कॅन द्या.' }
}
const D = $('sheet')
D.addEventListener('click', e => { if (e.target === D) D.close() })
const open = kids => { D.replaceChildren(...kids, el('button', 'Close', 'alt', { onclick: () => D.close() })); D.showModal() }
export function shopCard(id, batch, own) {
  const j = judge(id, { batch, own }), v = j.value != null ? { value: j.value, tap: j.tap.lo === j.tap.hi ? j.tap.lo : `${j.tap.lo}–${j.tap.hi}` } : null, big = el('p', '', 'shout')
  const lang = el('select', Object.keys(T).map(k => new Option(k))), ask = el('select', [new Option('Test it in front of me', 'test'), new Option('Show me the lab report', 'report'), new Option('Give me another can', 'other')])
  const put = () => { big.textContent = T[lang.value][ask.value](v); big.lang = { English: 'en', 'हिन्दी': 'hi', 'मराठी': 'mr' }[lang.value] }; lang.onchange = ask.onchange = put; put()
  open([el('h2', 'Show this to the shopkeeper'), el('div', [el('label', ['Language', lang]), el('label', ['Ask for', ask])], 'nums'), big])
}
export function complaint(id, name, batch, label) {
  const j = judge(id, { batch }), reps = reportsFor(id).slice(0, 4)
  const lines = ['To: Food Safety Officer', '', `Supplier on the label: ${name || '(fill in)'}`, `FSSAI number on the label: ${label?.licence || '(fill in)'}`, `Batch: ${batch || 'none printed / not known'}`, `Packing date: ${label?.packed ? label.packed.toLocaleDateString('en-IN') : 'none printed / not known'}`, `Bought in: ${where()}`, 'Shop name and address: (fill in)', '', 'What was observed:']
  if (j.value != null && j.pooled.n) lines.push(`- ${j.pooled.n === 1 ? 'One buyer' : j.pooled.n + ' buyers'} measured about ${j.pooled.value} ppm TDS with home meters. ${tapText(j.tap)[0].toUpperCase() + tapText(j.tap).slice(1)} ppm.`)
  reps.forEach(r => lines.push(`- ${r.what}`)); lines.push('- (add what you saw, with photos)', '', 'I have not had this water tested in a laboratory. I request that a sample be taken and tested.', '', 'Name and phone: (fill in)')
  const t = el('textarea', null, '', { value: lines.join('\n'), rows: 16 }), say = el('p', '', 'note'), a = el('a', 'Food Safety Connect', '', { href: 'https://foscos.fssai.gov.in/consumergrievance', target: '_blank', rel: 'noopener' })
  open([el('h2', 'Complaint, ready to edit'), el('p', 'Keep to what you saw or measured. A home reading isn’t proof.', 'note'), t, el('div', [el('button', 'Copy the text', '', { onclick: async () => { try { await navigator.clipboard.writeText(t.value); say.textContent = 'Copied.' } catch { t.select(); say.textContent = 'Press and hold the text to copy it.' } } })], 'row'), say, el('p', ['File it on ', a, ', the government’s food complaint site, or call the FSSAI helpline: 1800112100.'])])
}
