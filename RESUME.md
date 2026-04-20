# RESUME — Observatory, Vol. 01

Project paused mid-build. This note captures everything needed to pick up tomorrow in one read.

## Project folder

`/Users/felixgiering/Library/Application Support/Claude/local-agent-mode-sessions/7b2e1afd-3e8c-483e-9795-60b9f79fe84e/d3363cd2-d58c-49bf-90df-a7f34b991d3f/local_b6655788-9fdd-4703-96ae-cc20f7b6848d/outputs/felix-observatory`

(Same path, sandbox-side: `/sessions/ecstatic-jolly-wright/mnt/outputs/felix-observatory`.)

Files are snapshotted in a local git repo on `main` at commit `3860ee7` ("wip: pause for the day — resume tomorrow"). Nothing has been pushed to GitHub yet.

Intended final home on your Mac: `~/Projects/felix-observatory/` (folder does not yet exist — `~/Projects` will need to be created on resume).

## Concept (commit to this; don't re-litigate)

**"Observatory — Vol. 01"**: a daily almanac for one window. On each visit the site calibrates to where the reader is standing — today's live weather becomes a palette, the palette finds a painting from the Art Institute of Chicago's public collection, NASA's Astronomy Picture of the Day arrives as a cosmic counterpoint, and a short field note closes the issue. Behind the masthead, a hand-rolled procedural canvas sky animates in real time with the actual cloud cover, wind speed, and sun/moon position for the reader's coordinates. Editorial / brutalist tone — Fraunces serif, JetBrains Mono, hairline rules, oversized folio numbers, asymmetric grid, warm-paper palette with a dynamic accent derived from the day's weather mood. Deliberately print-object feeling; zero "AI landing page" vibes.

## Decisions already made (locked in)

**APIs (all keyless, no sign-up)**
- **Open-Meteo** `api.open-meteo.com/v1/forecast` — current weather, hourly temps, sunrise/sunset, wind, cloud cover, UV
- **Art Institute of Chicago** `api.artic.edu/api/v1/artworks/search` — matched painting, IIIF image at `artic.edu/iiif/2/{image_id}/full/1200,/0/default.jpg`
- **NASA APOD** `api.nasa.gov/planetary/apod?api_key=DEMO_KEY` — cosmos panel, handles `media_type: "video"` with `thumbnail_url`
- **BigDataCloud** `api.bigdatacloud.net/data/reverse-geocode-client` — turn geolocation into a city name
- **ipapi.co** — IP-based location fallback if browser geolocation is denied
- **Advice Slip** `api.adviceslip.com/advice` — the postscript field note

Fallback chain is already implemented: browser geo → IP → featured location-of-the-day (Lisbon / Kyoto / Reykjavík / Marrakesh / NY / Valparaíso / Hanoi, rotates daily).

**Typography**
- Display serif: **Fraunces** (variable, opsz/SOFT/WONK axes used aggressively for editorial feel)
- Labels / mono: **JetBrains Mono**
- Body fallback: **Inter**
- All via Google Fonts; single CSS `<link>` at top of `index.html`.

**Color system**
- Warm-paper base: `--paper #f1ece1`, `--ink #121110`, `--ink-soft #5d564a`
- Dark "cosmos" panel: `--dark #0c0b0a`, `--dark-ink #e9e0ce`
- `--accent` is set by JS at runtime from the matched mood's palette (see `MOODS` in `main.js`).

**Libraries**
- **None.** No GSAP, no three.js, no p5. The generative canvas is hand-rolled (value-noise + 5 parallaxed cloud bands + sun/moon disc + night stars + day-precip particles + vignette). Keep it dependency-free.

**Layout / sections**
Curtain (boot splash) → sticky Masthead → Hero (canvas + oversized folio + big serif title) → §01 The Reading (temp + dials + hourly sparkline) → §02 Today's Plate (ArtIC) → §03 The Cosmos (APOD, dark panel) → §04 Postscript (field note, huge pull-quote) → Colophon.

**Build step**
**None.** Plain `index.html` + `styles.css` + `main.js`. Works via GitHub Pages directly. `.nojekyll` already present. Script tag currently `<script src="main.js" defer></script>` (not a module — this lets `file://` work too).

## What's done

| File | Lines | Status |
| --- | --- | --- |
| `index.html` | 269 | **Complete** — curtain, masthead, hero, §01-§04 sections, colophon. All ids referenced by JS exist. |
| `styles.css` | 853 | **Complete** — design tokens, curtain animation, sticky masthead, hero grid, reveal transitions, section chrome, reading dials, plate frame with mat-board, dark cosmos panel, postscript pull-quote, colophon, reduced-motion respect, mobile media queries. |
| `main.js` | 904 | **Complete** — value-noise, SkyCanvas class (DPR-aware, reactive to weather), 3-tier geolocation, weather mood mapping, Open-Meteo / ArtIC / APOD / Advice-Slip fetch with fallbacks, hourly sparkline (Catmull-Rom to Bezier), Observatory orchestration class, IntersectionObserver scroll reveals, 30s clock tick. |
| `README.md` | 56 | **Complete** — concept, data sources, local run instructions, credits. Live URL is a placeholder (`FELIX_GITHUB_USER`). |
| `.gitignore`, `.nojekyll` | — | Present. |

**Sanity checks already run**
- `node --check main.js` → passes cleanly.
- All 51 ids referenced from JS map to 56 ids in the HTML (no missing refs).
- Repo initialized on `main`, one WIP commit.

## What's left

1. **Smoke-test in a real browser.** Load the site (either `python3 -m http.server` from the project folder, or open `index.html` via `file://`) and verify:
   - Curtain unveils after boot pipeline completes (~1–2s).
   - Canvas sky animates (cloud bands drift, sun/moon disc in place, stars if night, grain overlay visible).
   - Geolocation prompt appears → after approval, real weather data populates §01.
   - §02 ArtIC plate loads a matched painting image + metadata + link.
   - §03 APOD loads title/body/image (NASA DEMO_KEY is rate-limited → confirm it still works; fallback message shows if not).
   - §04 postscript shows a field-note sentence.
   - No errors in devtools console.
2. **Move to `~/Projects/felix-observatory/`.** Copy the folder out of the Claude outputs path and into a permanent dev location. `mkdir -p ~/Projects && cp -R "<this folder>" ~/Projects/felix-observatory && cd ~/Projects/felix-observatory`.
3. **Create public GitHub repo under Felix's account** (`gh auth status` should confirm login is in place; if not, run `gh auth login -h github.com -w` first). Then:
   ```sh
   gh repo create felix-observatory --public --source=. --remote=origin --push --description "A daily almanac. Weather → palette → painting → cosmos."
   ```
4. **Enable GitHub Pages on `main` / root**:
   ```sh
   gh api --method POST "repos/{owner}/felix-observatory/pages" -f "source[branch]=main" -f "source[path]=/"
   ```
   Wait ~60s for the first deploy, then `gh browse` the pages URL.
5. **Update `README.md`** — replace the `FELIX_GITHUB_USER` placeholder with Felix's actual GitHub username (`gh api user --jq .login`) and commit the edit.
6. **Final screenshot.** Use the computer-use screenshot tool on the live Pages URL (or localhost) and save the path. This is the deliverable to send back.

## Known watch-outs

- **NASA DEMO_KEY** rate limit is ~30/hr per IP. Fallback is already wired in; section will show "The sky above the sky. NASA's feed is quiet…" if the key is throttled. For a portfolio, it's worth eventually swapping to a personal key (register at api.nasa.gov, one-line change in `getApod()`).
- **APOD media_type === "video"**: code handles both `image` and `video` (uses `thumbnail_url`); if Today's APOD is an interactive HTML page there's no thumbnail — the section degrades to text-only.
- **Curtain**: only lifts after the full init pipeline resolves. If any API hangs, there's a `.catch()` at the bottom of `main.js` that forces `reveal()` so the page never stays stuck.
- **Sandbox↔Mac mount** threw a few `Operation not permitted` warnings during `git init` due to macOS extended attributes on the synced folder, but the commit succeeded (`3860ee7`). On the Mac side this may look clean; if `git` complains, just `rm -rf .git && git init -q -b main && git add -A && git commit -m …` to start fresh.

## Picking up tomorrow

Read this file first, then jump straight to "What's left" step 1. The whole thing from local smoke-test to live Pages URL should take ~10 minutes if nothing weird happens.
