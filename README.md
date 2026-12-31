# Can Check

A phone web app for 20-litre water cans. Scan the label before you pay and see whether earlier buyers' TDS readings look like RO water or like local tap water. It is a static site, so GitHub Pages can host it.

**It never says water is safe.** TDS cannot detect germs.

## Put it on GitHub Pages

1. Create a new **public** repository on GitHub.
2. Unzip the download, open the `can-check` folder and upload **what is inside it**, not the folder itself. `index.html` must sit on the first page of your repository.
3. Check that a `.github` folder is there. Computers often hide it, so it gets skipped. If it's missing, choose **Add file > Create new file**, name it `.github/workflows/site.yml` and paste that file's text.
4. Open **Settings > Pages**. Under **Source**, choose **GitHub Actions**.
5. Open the **Actions** tab, choose **Publish site** and press **Run workflow**. A failed first run from before step 4 is normal.
6. When it has a green tick, your app is at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

**If a run has a red cross**, open it and read the message. "is missing or empty" names a file to upload again. "Get Pages site failed" means step 4 isn't done.

**The simpler way, without the daily headline job:** in step 4 choose **Deploy from a branch**, then your branch and **/ (root)**. The app works the same, and everything in the repository can be opened from the site.

**To update later**, upload the changed files over the old ones. Keep your own `config.js` if you put keys in it.

With GitHub Actions, only the app's own files are published. The live camera and GPS need that https address.

To run it on a computer: `python3 -m http.server`, then open `http://localhost:8000`. Opening `index.html` by double-click won't work.

## Daily news

`data/news.json` holds the news. On your own site it stays fresh in two ways:

- **Every morning:** `.github/workflows/site.yml` adds new headlines from GDELT, a free open news index, and publishes the site again. To run it by hand, open **Actions > Publish site > Run workflow**.
- **When someone opens the app:** the page asks GDELT for the last three days, at most once every six hours on each phone.

These headlines are labelled as unchecked. The written cards above them (`items`) change only when somebody edits the file. GitHub pauses scheduled jobs in a repository with no activity for 60 days. Both routes were tested with a stand-in for GDELT, not the live service.

## Prices

`data/prices.json` lists prices seen on sellers' own pages, each with its link and the day it was last seen. The app hides any price not seen for 30 days, so refresh this file regularly. Never put a guessed price in it.

## Let buyers share readings

Without this step, readings stay on each phone. The sharing code was tested against a stand-in server, not a live Supabase project.

1. Make a free project at supabase.com and run this in its SQL editor:

```sql
create table readings (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  supplier text not null check (length(supplier) < 80),
  name text check (length(name) < 80), licence text check (length(licence) < 20), code text check (length(code) < 80),
  batch text check (length(batch) < 40), packed timestamptz,
  can int not null check (can between 0 and 5000), tap int check (tap between 1 and 5000),
  city text check (length(city) < 60), shop text check (length(shop) < 300), by text not null check (length(by) = 16)
);
alter table readings enable row level security;
create policy "anyone can read" on readings for select to anon using (true);
create policy "anyone can add" on readings for insert to anon with check (at > now() - interval '5 minutes' and at < now() + interval '5 minutes');
```

2. Put the project address and the public `anon` key in `config.js`. Never use the service key.

Anyone can add a reading, and `by` is only a random phone id, so a determined supplier could fake many buyers. Before a public launch, add sign-in or a phone check and a limit per person. Get legal advice before publishing results about named suppliers.

## List real shops from Google Maps

Without a key, the Shops tab links to a ready-made Google Maps search for the chosen city. To show the list inside the app:

1. In Google Cloud, make a project, turn on billing and enable **Places API (New)**.
2. Create an API key. Under **Application restrictions** choose **Websites** and add only your own address, such as `https://yourname.github.io/*`. Under **API restrictions** allow only Places API (New).
3. Set a daily quota limit, because Google charges beyond its free allowance and visitors can see the key.
4. Put the key in `config.js` as `GOOGLE_MAPS_KEY`.

Google's rules don't allow its listings to be saved or copied into the app, apart from the place id, so they are fetched fresh each time. Google also limits how many results a search returns, so this is a long list, not every shop. It was tested with a stand-in for Google, not a live key. A listing on Google Maps is not a food licence: only FSSAI's site shows who is registered.

## The AI

| Job | Method | File |
|---|---|---|
| Read a TDS meter photo | Two convolutional networks, trained from scratch on drawn displays, averaged over five looks | `models/meter-cnn*.json` |
| Estimate groundwater for every town | Kriging (Gaussian process over the map) from 74 measured cities | `tools/make_cities.py` |
| Judge RO, tap or mixed | Six voting neural networks with conformal cut-offs, trained on 280,000 simulated cans, fitted to real published readings (`ml/ground.py`) | `models/verdict.json` |
| Follow floating bits in live video | Gaussian background model, Kalman tracking and a small network trained on computer-made clips (`ml/speck_synth.mjs`, `ml/train_specks.py`) | `models/specks.json` |
| Compare strip colours | CIEDE2000 colour distance inside one photo | `lib/strip.js` |
| Read the label | Tesseract LSTM, ready-made | `vendor/` |
| Explain the verdict, pick the next test, forecast | Shapley values, Bayesian test planning, Gaussian process | `lib/smart.js` |
| Find planted readings, jumps and climbs | DBSCAN, change-point and trend fitting | `lib/check.js` |

Everything runs in the browser and photos never leave the phone. Scores are inside each model file and on the page.

**What to replace first:** the networks learned from generated data. Collect real meter photos, plus readings and strip results from cans whose treatment you know, then retrain:

```
pip install jax optax scikit-learn opencv-python pillow
cd ml && python3 train_meter.py 10 && python3 finetune_meter.py 6
python3 ground.py && python3 train_verdict.py && python3 calibrate_verdict.py
```

`finetune_meter.py` writes to `/tmp/meter-new.json`; copy it over `models/meter-cnn.json`. `train_meter.py` tests on the DSEG fonts (`npm i dseg`); change the font path inside it.

## Files

- `index.html`, `app.js`, `core.js`: the page, the tabs, and what every tab shares
- `views/`: `home`, `check`, `shops`, `tests`, `learn`, `how`, and `cans` for your own readings
- `lib/check.js`: label rules, pooling of readings, trends, when the app may answer
- `lib/nn.js`: runs the networks. `lib/look.js`: reads dried-drop and germ-vial photos
- `lib/draw.js`: pen, chart and AI map. `lib/cards.js`: shopkeeper card and complaint
- `lib/store.js`, `config.js`: saving and sharing. Problem reports stay on the phone, even with sharing on
- `lib/smart.js`: explanations, next test, forecast. `lib/places.js`: live Google Maps shop search
- `lib/motion.js`: scroll scenes and reveals. `lib/india.js`: the dot map. `views/learn.js`: the guide
- `data/cities.json`: 3,487 cities and towns from GeoNames (CC BY 4.0) with coordinates, groundwater figures and the 2019 tap water results
- `data/real.json`: every published reading and price the app shows, each with its source. Nothing in the app is invented
- `tools/test_logic.mjs`: run with `node tools/test_logic.mjs`

The Hindi and Marathi sentences in `lib/cards.js` need a check by a native speaker. The dried-drop and vial cut-offs in `lib/look.js` are guesses until they are tried on real photos.

`vendor/` holds Tesseract.js 5.1.1 (Apache 2.0) and zxing-wasm 2.2.0 (MIT, wrapping ZXing-C++, Apache 2.0). One word in `worker.min.js` is patched so the language file can be loaded from memory.

Brand prices in `data/real.json` were read in December 2026. Update them, and recheck the news in `views/learn.js`, before a public launch. Get legal advice before publishing buyers' readings about named brands or shops.

## Brand logos and fonts

- The brands' logos are their trademarks, so none are included. If a brand gives you permission, put its file in a folder called `logos` and name it under `BRAND_LOGOS` in `config.js`. It then shows on that brand's can.
- `data/brands.json` holds the brand list. Each name has a source. The app sorts it A to Z by itself. Add to it only with a source you have read.
- Fonts are in `fonts/`: Inter and Noto Sans Devanagari, both under the SIL Open Font License (texts included).

## Copyright

© 2026 Girish Bhola. The libraries in `vendor/` and the fonts in `fonts/` belong to their own authors and keep their own licences.
