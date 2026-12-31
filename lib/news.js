// Water news. data/news.json is refreshed every day; on your own site the page also asks GDELT, a free open news index, for headlines from the last few days.
export const TAGS = { raid: 'Raids', brand: 'Brands', rule: 'Rules', tap: 'Tap water', test: 'Tests' }
const WATER = /(packaged|bottled|drinking|mineral|tap|piped|contaminated|municipal)[ -]water|water[ -](cans?|jars?|bottles?|plants?|purifiers?|contamination|quality|samples?|tankers?)|\bRO (plant|water|unit)|bisleri|kinley|aquafina|bailley|rail neer|campa sure/i
const NOT = /cricket|\bfilm\b|movie|bollywood|\bstocks?\b|share price|\bIPO\b|horoscope|recipe|gift|discount|\bdeals?\b|best water (bottles?|purifiers?)|swimming|water polo/i
export const QUERY = '("packaged drinking water" OR "bottled water" OR "water cans" OR "contaminated water" OR "drinking water quality" OR "RO plant") sourcecountry:IN sourcelang:eng'
export const gdelt = (days = 3) => 'https://api.gdeltproject.org/api/v2/doc/doc?' + new URLSearchParams({ query: QUERY, mode: 'artlist', format: 'json', maxrecords: '75', timespan: days + 'd', sort: 'datedesc' })
const plain = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 3)
// keeps headlines that are about water people drink, drops repeats of the same story, newest first
export function tidy(list, keep = 24) {
  const out = []
  for (const a of list) {
    if (!a.title || !/^https?:\/\//.test(a.url) || !WATER.test(a.title) || NOT.test(a.title)) continue
    const w = plain(a.title); if (out.some(o => { const v = plain(o.title), n = w.filter(x => v.includes(x)).length; return o.url === a.url || n / Math.max(1, Math.min(v.length, w.length)) > .6 })) continue
    out.push(a)
  }
  return out.sort((a, b) => b.date < a.date ? -1 : b.date > a.date ? 1 : 0).slice(0, keep)
}
export const fromGdelt = j => (j.articles || []).map(a => ({ title: a.title.replace(/\s+([,.:;?!’'%)])/g, '$1').replace(/\s+/g, ' ').trim(), url: a.url, source: (a.domain || '').replace(/^www\./, ''), date: String(a.seendate).replace(/^(\d{4})(\d\d)(\d\d).*/, '$1-$2-$3') }))
export const load = () => fetch('data/news.json', { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('news'); return r.json() })
// at most once every six hours on each phone, and never inside the Claude preview, which has no way out to the internet
export async function live() {
  const own = location.protocol === 'https:' && !/claude|anthropic/.test(location.hostname); if (!own && !globalThis.__liveNews) return null
  try { const c = JSON.parse(localStorage.getItem('cc-news') || 'null'); if (c && Date.now() - c.at < 216e5) return c } catch { }
  try { const r = await fetch(gdelt(), { signal: AbortSignal.timeout(12000) }); if (!r.ok) return null; const c = { at: Date.now(), list: tidy(fromGdelt(await r.json())) }; try { localStorage.setItem('cc-news', JSON.stringify(c)) } catch { } return c } catch { return null }
}
