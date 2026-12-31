// Run every day by .github/workflows/site.yml. Adds fresh headlines from GDELT to data/news.json. Leaves the file alone if anything goes wrong.
import fs from 'fs'
import { gdelt, fromGdelt, tidy } from '../lib/news.js'
const file = new URL('../data/news.json', import.meta.url), D = JSON.parse(fs.readFileSync(file)), url = process.env.NEWS_URL || gdelt(3), wait = s => new Promise(r => setTimeout(r, s * 1000))
let got = null
for (let i = 0; i < 4 && !got; i++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status); got = fromGdelt(await r.json()) } catch (e) { console.log(`Try ${i + 1} failed: ${e.message}`); if (i < 3) await wait(process.env.NEWS_URL ? 0 : 20) } }
if (!got) { console.log('No news this time. The file is unchanged.'); process.exit(0) }
const cut = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
D.auto = tidy([...got, ...(D.auto || [])].filter(a => a.date >= cut), 40); D.auto_updated = new Date().toISOString()
fs.writeFileSync(file, JSON.stringify(D, null, 1)); console.log(`${got.length} headlines read, ${D.auto.length} kept.`)
