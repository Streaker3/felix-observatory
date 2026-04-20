# Observatory — Vol. 01

A daily almanac for one window. Today's weather becomes a palette; the palette finds a painting; tonight's cosmos arrives as a postscript.

Live: **https://FELIX_GITHUB_USER.github.io/felix-observatory/** &nbsp;·&nbsp; no build step &nbsp;·&nbsp; no sign-in &nbsp;·&nbsp; no backend

---

## Concept

Every visit is calibrated to where the reader is standing. The site pulls live weather from the reader's coordinates, maps the conditions to a mood and a color palette, and uses that palette to select a painting from the Art Institute of Chicago's public collection. A NASA APOD image follows as a counterpoint, and a small "field note" closes the issue. A procedural canvas sky behind the masthead animates in real time with the actual cloud cover, wind speed, and sun/moon position for the reader's location.

The whole thing is typeset like a printed object: Fraunces for display, JetBrains Mono for labels, hairline rules, oversized folio numbers, asymmetric grid.

## Data sources (all keyless, no sign-up required)

| Source | Used for |
| --- | --- |
| **Open-Meteo** (`api.open-meteo.com`) | current weather, hourly forecast, sunrise/sunset |
| **Art Institute of Chicago** (`api.artic.edu`) | the "plate" — one painting matched to today's mood |
| **NASA APOD** (`api.nasa.gov`, DEMO_KEY) | the "cosmos" section |
| **BigDataCloud reverse-geocode** | turning coordinates into a city name |
| **ipapi.co** | IP-based location fallback if geolocation is denied |
| **Advice Slip** (`api.adviceslip.com`) | postscript field note |

The page degrades gracefully if any of these is unreachable: the curtain still lifts, the weather still paints what it can, and the site shows the featured "location of the day" if geolocation fails.

## Running locally

No build step. Just serve the folder:

```sh
cd felix-observatory
python3 -m http.server 5173
# → open http://localhost:5173
```

Or simply open `index.html` in a browser. Modern ES modules require an HTTP origin, so the `python3 -m http.server` route is the reliable one.

## Structure

```
felix-observatory/
├── index.html       page skeleton, semantic sections
├── styles.css       hand-set type system, grid, curtain, sections
├── main.js          orchestration + procedural SkyCanvas + APIs
└── README.md
```

The generative sky canvas is hand-rolled (no three.js, no p5): a small value-noise function drives five parallaxed cloud bands whose opacity is the real cloud-cover percentage, wind speed becomes horizontal drift, sunrise/sunset move the sun/moon disc across the horizon, and at night 180 twinkling stars fill the space instead.

## Credits

Made by Felix. Set in [Fraunces](https://fonts.google.com/specimen/Fraunces) (display) and [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (labels).

No tracking. No analytics. No data leaves your browser; coordinates, if shared, are used in-page only.
