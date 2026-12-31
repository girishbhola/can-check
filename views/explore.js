// The can you can turn, with what to check on each part.
import { $, el, city, onChange, tapLevel, real } from '../core.js'
import { brandCan } from '../lib/brand.js'
import { calm, replay } from '../lib/motion.js'
const PARTS = [
  ['cap', 'Cap and seal', 'Turn the cap before you pay. The band should be tight and in one piece. Delhi Police have seized fake caps, stickers and barcodes made for branded jars.', 'https://www.tribuneindia.com/news/delhi/fake-packaged-water-racket-busted-in-shakurpur-2-held/amp', 'The Tribune'],
  ['label', 'Label', 'Find the licence number, batch, packing date and best-before date. Maharashtra ordered all of these onto every pack in December 2026. The brand should match the cap.', 'https://www.freepressjournal.in/mumbai/maharashtra-fda-tightens-packaged-water-norms-after-fssai-prosecution-mandates-monthly-tests-and-warns-of-10-lakh-penalty-for-violations', 'Free Press Journal'],
  ['wall', 'Wall of the jar', 'Run a finger over it. Germs hide in scratches where washing can’t reach. In Kathmandu, gut germs in jar water were linked to scratched and dented jars.', 'https://www.researchgate.net/publication/387844044_Assessment_of_Physico-Chemical_and_Bacteriological_Quality_of_Jar_Water_Marketed_In_Kathmandu_Metropolitan_City', 'Kathmandu study'],
  ['neck', 'Neck', 'Hold the can against the light. Look for green film or slime around the neck and base, where washing is hardest.', null, null],
  ['water', 'Water', 'India’s standard says it must be clear, with no sediment or floating bits, and no cloudier than 2 NTU. Dissolved salts are invisible. The orange dots are only a drawing, one for about every 4 mg/L.', 'https://services.bis.gov.in/tmp/1734690414.pdf', 'BIS standard']]
let api = null; $('x3-stage').prepend(brandCan({ id: '' }, null, true))
let now = 0
function show(i) { now = i; const p = PARTS[i]; [...$('x3-tabs').children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); $('x3-h').textContent = p[1]; $('x3-p').replaceChildren(p[2] + ' ', p[3] ? el('a', p[4], '', { href: p[3], target: '_blank', rel: 'noopener' }) : ''); replay($('x3-card'), 'swapin'); api?.show(p[0]); $('x3-act').hidden = p[0] !== 'water' && p[0] !== 'label'; $('x3-act').textContent = p[0] === 'water' ? 'Look for floating bits' : 'Scan a label'; $('x3-act').onclick = () => { if (p[0] === 'water') { location.hash = 'tests'; setTimeout(() => { $('t-specks').open = true; $('t-specks').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }) }, 500) } else location.hash = 'check' } }
$('x3-tabs').append(...PARTS.map((p, i) => el('button', p[1], 'chip', { type: 'button', onclick: () => show(i) })))
const LEVEL = () => { const t = tapLevel(); return { ro: 27, tap: Math.round((t.lo + t.hi) / 2) } }
function salt(k) { for (const b of $('x3-salt').children) b.setAttribute('aria-pressed', b.value === k); const n = LEVEL()[k]; api?.salts(Math.round(n / 4)); $('x3-n').textContent = k === 'ro' ? '27 mg/L, as a lab measured in Kinley’s jar before March 2017' : `about ${n} mg/L, the middle of the tap range for ${city().name.split(' (')[0]}` }
for (const b of $('x3-salt').children) b.onclick = () => salt(b.value)
let kind = 'tap'; $('x3-salt').addEventListener('click', e => { if (e.target.value) kind = e.target.value }); onChange(() => salt(kind))
$('x3-l').onclick = () => api?.nudge(-1); $('x3-r').onclick = () => api?.nudge(1)
new IntersectionObserver(async (e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); try { const m = await import('../lib/can3d.js'); await document.fonts?.ready; api = m.can3d($('x3'), { calm }); $('x3-stage').classList.add('ready'); salt(kind); setTimeout(() => api.show(PARTS[now][0]), 700) } catch { $('x3-stage').hidden = true } }, { rootMargin: '900px' }).observe($('x3-stage'))
show(0); salt('tap')
