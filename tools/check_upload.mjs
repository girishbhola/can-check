// Run by .github/workflows/site.yml before publishing. Names any app file that didn't make it into the upload.
import fs from 'fs'
const need = `
app.js
config.js
core.js
data/brands.json
data/cities.json
data/news.json
data/prices.json
data/real.json
fonts/OFL-Inter.txt
fonts/OFL-Noto.txt
fonts/devanagari.woff2
fonts/inter.woff2
fonts/rupee.woff2
index.html
lib/brain.js
lib/brand.js
lib/can3d.js
lib/cards.js
lib/check.js
lib/directory.js
lib/draw.js
lib/india.js
lib/look.js
lib/motion.js
lib/news.js
lib/nn.js
lib/places.js
lib/smart.js
lib/specks.js
lib/store.js
lib/strip.js
models/meter-cnn-2.json
models/meter-cnn.json
models/meter-scores.json
models/specks.json
models/verdict.json
start.js
sw.js
vendor/eng-traineddata.json
vendor/tesseract-core-lstm.wasm.js
vendor/tesseract-core-simd-lstm.wasm.js
vendor/tesseract.min.js
vendor/three-LICENSE.txt
vendor/three.module.min.js
vendor/worker.min.js
vendor/zxing-reader.js
vendor/zxing_reader.wasm
views/cans.js
views/check.js
views/explore.js
views/home.js
views/how.js
views/lab.js
views/learn.js
views/news.js
views/shops.js
views/tests.js
`.trim().split('\n')
const bad = need.filter(f => !fs.existsSync(f) || !fs.statSync(f).size), broken = need.filter(f => f.endsWith('.json') && !bad.includes(f)).filter(f => { try { JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return true } })
for (const f of bad) console.log(`::error::${f} is missing or empty. Upload it again, in the same folder.`)
for (const f of broken) console.log(`::error::${f} is damaged. Upload it again.`)
if (bad.length || broken.length) process.exit(1)
console.log(`All ${need.length} app files are here.`)
