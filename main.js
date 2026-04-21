/* =================================================================
   OBSERVATORY — main.js
   Ties together Open-Meteo (weather), Art Institute of Chicago
   (painting), NASA APOD (cosmos) and an Advice-Slip "field note".
   The generative canvas (SkyCanvas) reacts to live conditions.
   ================================================================= */

// -----------------------------------------------------------------
// 0. Small helpers
// -----------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp  = (a, b, t) => a + (b - a) * t;

const fmtInt = (n) => (Number.isFinite(n) ? Math.round(n).toString() : "—");
const fmtTime = (iso) => {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch { return "—"; }
};

const todayISO = () => {
  const d = new Date();
  return d.toISOString().slice(0, 10);
};

const issueNumber = () => {
  // days since epoch.  Gives every day a distinct issue number.
  return Math.floor(Date.now() / 86400000) - 20000;
};

function setAccent(hex) {
  document.documentElement.style.setProperty("--accent", hex);
  const rgba = (() => {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return `rgba(${r}, ${g}, ${b}, 0.18)`;
  })();
  document.documentElement.style.setProperty("--accent-soft", rgba);
}

function setText(id, text) { const el = $(id); if (el) el.textContent = text; }

function log(status) {
  const live = $("live");
  if (live) live.textContent = status;
  const curt = $("curtain-status");
  if (curt) curt.textContent = status;
}

function bar(id, pct) {
  const el = document.getElementById(id);
  if (el) el.style.width = clamp(pct, 0, 100) + "%";
}

// -----------------------------------------------------------------
// 1. Weather-code → mood, palette, ArtIC query
//    Codes are WMO — per Open-Meteo docs.
// -----------------------------------------------------------------
const MOODS = {
  clear: {
    label: "Clear skies.",
    query: ["landscape summer field sunlit", "meadow landscape"],
    palette: { accent:"#c05a2a", sky1:"#e5c59a", sky2:"#6c95bc", sun:"#fbe3a8", cloud:"#fff2d8" },
  },
  partly: {
    label: "Partly cloudy.",
    query: ["clouds landscape", "sky clouds painting"],
    palette: { accent:"#976b3c", sky1:"#d7d9d2", sky2:"#8ca3b0", sun:"#f0dfb9", cloud:"#f2ebd9" },
  },
  overcast: {
    label: "Overcast.",
    query: ["overcast harbor", "grey landscape tonalist"],
    palette: { accent:"#66655e", sky1:"#b8b6ae", sky2:"#86857e", sun:"#d7d3c2", cloud:"#d9d5c5" },
  },
  fog: {
    label: "Fog.",
    query: ["fog river morning", "mist tonalist"],
    palette: { accent:"#7d7368", sky1:"#d5cfc2", sky2:"#a9a396", sun:"#dbd4c1", cloud:"#e0dac9" },
  },
  drizzle: {
    label: "Drizzle.",
    query: ["rainy paris street", "umbrella street"],
    palette: { accent:"#59707d", sky1:"#aab3b9", sky2:"#7d8893", sun:"#b8c0c4", cloud:"#cfd4d6" },
  },
  rain: {
    label: "Rain.",
    query: ["rain seine landscape", "rain japanese woodblock"],
    palette: { accent:"#3f5e79", sky1:"#8a98a4", sky2:"#596773", sun:"#a3aeb6", cloud:"#b9c0c3" },
  },
  snow: {
    label: "Snow.",
    query: ["winter snow landscape", "snow fields hiroshige"],
    palette: { accent:"#5a6773", sky1:"#d8dbdc", sky2:"#a8b0b6", sun:"#e8eaec", cloud:"#eef0f0" },
  },
  storm: {
    label: "Thunderstorm.",
    query: ["storm landscape painting", "thunderstorm clouds"],
    palette: { accent:"#8a5a2d", sky1:"#4b4e55", sky2:"#1f2228", sun:"#d1a75a", cloud:"#6a6d72" },
  },
  night: {
    label: "Night.",
    query: ["night sky moon", "starry night landscape"],
    palette: { accent:"#a58f5c", sky1:"#1a2a44", sky2:"#05060b", sun:"#f2e4b8", cloud:"#1c2b44" },
  },
};

// WMO code → mood key
function moodFromCode(code, isDay) {
  if (!isDay) {
    if ([95, 96, 99].includes(code)) return "storm";
    return "night";
  }
  if (code === 0) return "clear";
  if ([1, 2].includes(code)) return "partly";
  if ([3].includes(code)) return "overcast";
  if ([45, 48].includes(code)) return "fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 99].includes(code)) return "storm";
  return "partly";
}

const WMO_TEXT = {
  0: "Clear skies", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Depositing rime fog",
  51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
  56: "Light freezing drizzle", 57: "Dense freezing drizzle",
  61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
  66: "Light freezing rain", 67: "Heavy freezing rain",
  71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
  77: "Snow grains",
  80: "Rain showers", 81: "Heavy rain showers", 82: "Violent rain showers",
  85: "Snow showers", 86: "Heavy snow showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail",
};

const DIRS = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
const windDir = (deg) => DIRS[Math.round(((deg % 360) / 22.5)) % 16];

// -----------------------------------------------------------------
// 2. Inline value-noise (tiny Perlin-ish) for the cloud shapes
// -----------------------------------------------------------------
const _perm = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  // deterministic shuffle so clouds look the same across reloads-within-a-day-ish
  let seed = 0x2f6e2b1;
  for (let i = 255; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) _perm[i] = p[i & 255];
})();
const _fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const _hash = (x, y) => _perm[(x & 255) + _perm[y & 255]] / 255;

function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = _fade(xf), v = _fade(yf);
  const a = lerp(_hash(xi, yi),     _hash(xi+1, yi),     u);
  const b = lerp(_hash(xi, yi+1),   _hash(xi+1, yi+1),   u);
  return lerp(a, b, v);
}

// -----------------------------------------------------------------
// 3. SkyCanvas — procedural sky that reacts to live weather
// -----------------------------------------------------------------
class SkyCanvas {
  constructor(el) {
    this.canvas = el;
    this.ctx = el.getContext("2d", { alpha: true });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.state = null;
    this.particles = [];
    this.t = 0;
    this.last = performance.now();
    this.running = false;
    this.loopFn = this.loop.bind(this);

    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);
  }

  setState(s) {
    this.state = s;
    this.particles = [];
    // stars by night; rain/snow drops by day if precipitating
    if (!s.isDay) {
      const n = 180;
      for (let i = 0; i < n; i++) {
        this.particles.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h * 0.85,
          r: Math.random() * 1.3 + 0.15,
          t: Math.random() * Math.PI * 2,
          s: Math.random() * 0.6 + 0.15,
          kind: "star",
        });
      }
    } else if (s.precip) {
      const n = 120;
      for (let i = 0; i < n; i++) {
        this.particles.push({
          x: Math.random() * this.w,
          y: Math.random() * this.h,
          r: 0, t: 0,
          s: Math.random() * 0.6 + 0.6,
          kind: s.snow ? "flake" : "drop",
        });
      }
    }
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.canvas.width  = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // re-seed particles across new size
    if (this.state) this.setState(this.state);
  }

  start() {
    if (this.running) return;
    this.running = true;
    requestAnimationFrame(this.loopFn);
  }

  stop() {
    this.running = false;
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    this.render();
    requestAnimationFrame(this.loopFn);
  }

  render() {
    const { ctx, w, h, state, t } = this;
    if (!state) return;

    // ─ sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, state.palette.sky2);
    g.addColorStop(0.55, mixColor(state.palette.sky2, state.palette.sky1, 0.6));
    g.addColorStop(1, state.palette.sky1);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // ─ horizon halo (warmer band near the ground)
    const halo = ctx.createLinearGradient(0, h * 0.55, 0, h);
    halo.addColorStop(0, "rgba(255,220,170,0)");
    halo.addColorStop(1, state.isDay ? "rgba(255,220,170,0.22)" : "rgba(120,130,160,0.2)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // ─ sun / moon
    const sunX = w * state.sunPos;
    const sunY = h * (0.14 + (1 - Math.sin(Math.PI * clamp(state.dayProgress, 0, 1))) * 0.22);
    const sunR = Math.min(w, h) * (state.isDay ? 0.11 : 0.09);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const rg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR * 5);
    rg.addColorStop(0, hexA(state.palette.sun, 0.85));
    rg.addColorStop(0.25, hexA(state.palette.sun, 0.35));
    rg.addColorStop(1, hexA(state.palette.sun, 0.0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // solid disc
    ctx.save();
    ctx.fillStyle = state.palette.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();

    if (!state.isDay) {
      // moon crater: subtract darker patch for crescent vibe
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = hexA(state.palette.sky2, 0.85);
      ctx.beginPath();
      ctx.arc(sunX + sunR * 0.45, sunY - sunR * 0.1, sunR * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ─ stars (night) — draw before clouds so clouds occlude them
    if (!state.isDay) {
      ctx.fillStyle = state.palette.sun;
      for (const p of this.particles) {
        p.t += 0.03 * p.s;
        const a = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(p.t));
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // ─ cloud bands, parallaxed
    const cover = clamp(state.cloudCover / 100, 0.02, 1);
    const drift = t * (state.windSpeed * 0.6 + 8);
    const bands = 5;
    for (let band = 0; band < bands; band++) {
      const yBase = h * (0.12 + band * 0.17);
      const amp = 22 + band * 10;
      const speed = drift * (1 - band * 0.14);
      const scale = 0.0025 + band * 0.0006;
      const alpha = cover * (0.11 + band * 0.09) * (state.isDay ? 1 : 0.75);
      const color = state.palette.cloud;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-40, h + 40);
      for (let x = -40; x <= w + 40; x += 10) {
        const nx = (x + speed) * scale;
        const nv = noise2(nx, band * 2.1);
        const nv2 = noise2(nx * 3.3 + 30, band * 2.1 + 9);
        const y = yBase + Math.sin((x + speed * 0.7) * 0.004) * amp + nv * 52 + nv2 * 20;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w + 40, h + 40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ─ precipitation (daytime rain/snow)
    if (state.precip && state.isDay) {
      ctx.save();
      if (state.snow) {
        ctx.fillStyle = "rgba(240,244,248,.85)";
        for (const p of this.particles) {
          p.y += p.s * 20;
          p.x += Math.sin(p.y * 0.02) * 0.6 + state.windSpeed * 0.08;
          if (p.y > h) { p.y = -10; p.x = Math.random() * w; }
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.2 + p.s, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = "rgba(220,228,234,.45)";
        ctx.lineWidth = 1;
        for (const p of this.particles) {
          p.y += p.s * 50;
          p.x -= state.windSpeed * 0.25;
          if (p.y > h) { p.y = -20; p.x = Math.random() * (w + 200); }
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 3, p.y + 12);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // ─ subtle vignette
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.6, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.95);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, state.isDay ? "rgba(10,10,10,0.28)" : "rgba(0,0,0,0.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
}

// small color helpers
function hexA(hex, a) {
  const h = hex.replace("#","");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}
function mixColor(a, b, t) {
  const ha = parseInt(a.replace("#",""), 16), hb = parseInt(b.replace("#",""), 16);
  const ar=(ha>>16)&255, ag=(ha>>8)&255, ab=ha&255;
  const br=(hb>>16)&255, bg=(hb>>8)&255, bb=hb&255;
  const r = Math.round(lerp(ar,br,t)), g = Math.round(lerp(ag,bg,t)), c = Math.round(lerp(ab,bb,t));
  return `rgb(${r},${g},${c})`;
}

// -----------------------------------------------------------------
// 4. Location (browser geo → IP fallback → default-of-the-day)
// -----------------------------------------------------------------
const FEATURED = [
  { name: "Lisbon",     country: "Portugal",   lat: 38.7223, lon: -9.1393 },
  { name: "Kyoto",      country: "Japan",      lat: 35.0116, lon: 135.7681 },
  { name: "Reykjavík",  country: "Iceland",    lat: 64.1466, lon: -21.9426 },
  { name: "Marrakesh",  country: "Morocco",    lat: 31.6295, lon: -7.9811 },
  { name: "New York",   country: "USA",        lat: 40.7128, lon: -74.0060 },
  { name: "Valparaíso", country: "Chile",      lat: -33.047, lon: -71.618 },
  { name: "Hanoi",      country: "Vietnam",    lat: 21.0278, lon: 105.8342 },
];

async function getLocation() {
  // 1) Browser geolocation (short timeout — we don't want to hang)
  const geo = await new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    const timer = setTimeout(() => resolve(null), 4000);
    navigator.geolocation.getCurrentPosition(
      (pos) => { clearTimeout(timer); resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, source: "browser" }); },
      () => { clearTimeout(timer); resolve(null); },
      { maximumAge: 300000, timeout: 3500 }
    );
  });

  if (geo) {
    // try to reverse-geocode (keyless)
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${geo.lat}&longitude=${geo.lon}&localityLanguage=en`);
      if (r.ok) {
        const j = await r.json();
        geo.name = j.city || j.locality || j.principalSubdivision || "here";
        geo.country = j.countryName || "";
      }
    } catch (_) { /* ignore */ }
    return geo;
  }

  // 2) IP-based fallback
  try {
    const r = await fetch("https://ipapi.co/json/");
    if (r.ok) {
      const j = await r.json();
      if (j.latitude != null && j.longitude != null) {
        return { lat: +j.latitude, lon: +j.longitude, name: j.city, country: j.country_name, source: "ip" };
      }
    }
  } catch (_) { /* ignore */ }

  // 3) Featured default, rotating daily
  const d = issueNumber();
  const feat = FEATURED[((d % FEATURED.length) + FEATURED.length) % FEATURED.length];
  return { ...feat, source: "featured" };
}

// -----------------------------------------------------------------
// 5. Open-Meteo weather
// -----------------------------------------------------------------
async function getWeather(lat, lon) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  const p = url.searchParams;
  p.set("latitude", lat.toFixed(4));
  p.set("longitude", lon.toFixed(4));
  p.set("current", "temperature_2m,apparent_temperature,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,relative_humidity_2m,is_day,uv_index,precipitation");
  p.set("hourly", "temperature_2m");
  p.set("daily", "sunrise,sunset,temperature_2m_max,temperature_2m_min");
  p.set("forecast_days", "2");
  p.set("timezone", "auto");
  p.set("wind_speed_unit", "kmh");
  const r = await fetch(url);
  if (!r.ok) throw new Error("Open-Meteo " + r.status);
  return r.json();
}

// -----------------------------------------------------------------
// 6. Art Institute of Chicago — matched painting
// -----------------------------------------------------------------
async function getPainting(queries, seed) {
  const field = "id,title,artist_title,date_display,image_id,classification_titles,medium_display,thumbnail";
  for (const q of queries) {
    try {
      const url = new URL("https://api.artic.edu/api/v1/artworks/search");
      url.searchParams.set("q", q);
      url.searchParams.set("fields", field);
      url.searchParams.set("limit", "25");
      const r = await fetch(url);
      if (!r.ok) continue;
      const j = await r.json();
      const hits = (j.data || []).filter(d => d.image_id);
      if (!hits.length) continue;
      // prefer classified paintings when possible
      const paintings = hits.filter(h => (h.classification_titles || []).some(t => /paint/i.test(t)));
      const pool = paintings.length ? paintings : hits;
      const idx = Math.abs(seed) % pool.length;
      const pick = pool[idx];
      return {
        id: pick.id,
        title: pick.title || "Untitled",
        artist: pick.artist_title || "Unknown",
        date: pick.date_display || "",
        image: `https://www.artic.edu/iiif/2/${pick.image_id}/full/1200,/0/default.jpg`,
        medium: pick.medium_display || "",
      };
    } catch (_) { /* try next query */ }
  }
  return null;
}

// -----------------------------------------------------------------
// 7. NASA APOD (DEMO_KEY — rate-limited, graceful fallback)
// -----------------------------------------------------------------
async function getApod() {
  try {
    const r = await fetch("https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY&thumbs=true");
    if (!r.ok) throw new Error("NASA " + r.status);
    return r.json();
  } catch (e) {
    return null;
  }
}

// -----------------------------------------------------------------
// 8. Field-note API (Advice Slip — CORS-enabled, keyless)
// -----------------------------------------------------------------
async function getFieldNote() {
  try {
    const r = await fetch("https://api.adviceslip.com/advice?_=" + Date.now());
    if (!r.ok) throw new Error("advice " + r.status);
    const j = await r.json();
    return j.slip?.advice || null;
  } catch (_) {
    const fallback = [
      "Look up once an hour. The sky has been repainting itself without you.",
      "A day is a small country. Draw its map while it is still open.",
      "The weather forecasts nothing about you.",
    ];
    const i = Math.abs(issueNumber()) % fallback.length;
    return fallback[i];
  }
}

// -----------------------------------------------------------------
// 9. Hourly temperature sparkline (SVG)
// -----------------------------------------------------------------
function drawHours(container, times, temps) {
  if (!container) return;
  container.innerHTML = "";
  if (!temps || temps.length < 2) return;
  const w = container.clientWidth || 400;
  const h = container.clientHeight || 300;
  const pad = { l: 18, r: 14, t: 18, b: 18 };
  const min = Math.min(...temps), max = Math.max(...temps);
  const span = Math.max(1, max - min);
  const sx = (i) => pad.l + (i / (temps.length - 1)) * (w - pad.l - pad.r);
  const sy = (v) => pad.t + (1 - (v - min) / span) * (h - pad.t - pad.b);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("width", "100%"); svg.setAttribute("height", "100%");

  // smooth path using Catmull-Rom → Bezier
  let d = `M ${sx(0)} ${sy(temps[0])}`;
  for (let i = 0; i < temps.length - 1; i++) {
    const x0 = sx(Math.max(0, i - 1)), y0 = sy(temps[Math.max(0, i - 1)]);
    const x1 = sx(i),                   y1 = sy(temps[i]);
    const x2 = sx(i + 1),               y2 = sy(temps[i + 1]);
    const x3 = sx(Math.min(temps.length - 1, i + 2)), y3 = sy(temps[Math.min(temps.length - 1, i + 2)]);
    const c1x = x1 + (x2 - x0) / 6, c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6, c2y = y2 - (y3 - y1) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  // fill polygon
  const fill = document.createElementNS("http://www.w3.org/2000/svg", "path");
  fill.setAttribute("d", d + ` L ${sx(temps.length - 1)} ${h - pad.b} L ${pad.l} ${h - pad.b} Z`);
  fill.setAttribute("fill", "rgba(18,17,16,0.08)");
  svg.appendChild(fill);

  // stroke
  const stroke = document.createElementNS("http://www.w3.org/2000/svg", "path");
  stroke.setAttribute("d", d);
  stroke.setAttribute("fill", "none");
  stroke.setAttribute("stroke", "#121110");
  stroke.setAttribute("stroke-width", "1.4");
  stroke.setAttribute("stroke-linecap", "round");
  stroke.setAttribute("stroke-linejoin", "round");
  svg.appendChild(stroke);

  // dots + labels every 3 hours
  for (let i = 0; i < temps.length; i++) {
    if (i % 3 !== 0) continue;
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("cx", sx(i)); dot.setAttribute("cy", sy(temps[i]));
    dot.setAttribute("r", 2.2); dot.setAttribute("fill", "#121110");
    svg.appendChild(dot);

    const lab = document.createElementNS("http://www.w3.org/2000/svg", "text");
    const hour = new Date(times[i]).getHours().toString().padStart(2, "0");
    lab.setAttribute("x", sx(i)); lab.setAttribute("y", h - 4);
    lab.setAttribute("text-anchor", "middle");
    lab.setAttribute("font-family", "JetBrains Mono, monospace");
    lab.setAttribute("font-size", "9");
    lab.setAttribute("letter-spacing", "0.08em");
    lab.setAttribute("fill", "#5d564a");
    lab.textContent = hour;
    svg.appendChild(lab);
  }

  // min/max tick
  const maxIdx = temps.indexOf(Math.max(...temps));
  const maxLab = document.createElementNS("http://www.w3.org/2000/svg", "text");
  maxLab.setAttribute("x", sx(maxIdx));
  maxLab.setAttribute("y", sy(temps[maxIdx]) - 8);
  maxLab.setAttribute("text-anchor", "middle");
  maxLab.setAttribute("font-family", "Fraunces, serif");
  maxLab.setAttribute("font-size", "13");
  maxLab.setAttribute("fill", "#121110");
  maxLab.textContent = Math.round(temps[maxIdx]) + "°";
  svg.appendChild(maxLab);

  container.appendChild(svg);
}

// -----------------------------------------------------------------
// 10. Orchestration
// -----------------------------------------------------------------
class Observatory {
  constructor() {
    this.sky = new SkyCanvas($("sky-canvas"));
  }

  async start() {
    this.tickClock();
    setInterval(() => this.tickClock(), 30_000);

    this.setProgress(8, "Taking bearing…");
    const loc = await getLocation();

    this.setProgress(22, "Lowering the thermometer…");
    let weather = null;
    try { weather = await getWeather(loc.lat, loc.lon); }
    catch (e) { console.error("weather failed:", e); }

    const moodKey = weather
      ? moodFromCode(weather.current.weather_code, weather.current.is_day)
      : "partly";
    const mood = MOODS[moodKey];

    // set accent and paint everything we can before the images arrive
    setAccent(mood.palette.accent);
    this.paintMeta(loc, weather, moodKey);
    this.paintReading(loc, weather, moodKey);
    this.configureSky(weather, mood, moodKey);

    this.setProgress(45, "Consulting the gallery…");
    // Painting: derive a seed from the issue number so it changes daily
    const painting = await getPainting(mood.query, issueNumber() + moodKey.length);
    this.paintPlate(painting, mood, moodKey);

    this.setProgress(72, "Pointing the telescope…");
    const apod = await getApod();
    this.paintCosmos(apod);

    this.setProgress(90, "Composing the postscript…");
    const note = await getFieldNote();
    this.paintPostscript(note, loc);

    this.setProgress(100, "Ready.");
    await delay(380);
    this.reveal();

    // kick in-view-fades
    this.initScrollReveals();
  }

  setProgress(pct, text) {
    const bar = $("curtain-bar");
    if (bar) bar.style.width = pct + "%";
    log(text);
  }

  tickClock() {
    const now = new Date();
    const d = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    const t = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setText("meta-date",   d);
    setText("meta-clock",  t);
    setText("reading-date", d);
    setText("cosmos-date",  d);
    setText("published",    d);
    setText("ps-time",      t);
    setText("copy-year",    String(now.getFullYear()));
  }

  paintMeta(loc, weather, moodKey) {
    const locLabel = loc.name
      ? `${loc.name}${loc.country ? ", " + loc.country : ""}`
      : `${loc.lat.toFixed(2)}°, ${loc.lon.toFixed(2)}°`;
    setText("meta-loc", locLabel);
    setText("ps-loc",   locLabel);
    setText("cred-lat", loc.lat.toFixed(3) + "°");
    setText("cred-lon", loc.lon.toFixed(3) + "°");
    setText("cred-climate", `${moodKey[0].toUpperCase() + moodKey.slice(1)} · № ${issueNumber()}`);
  }

  paintReading(loc, w, moodKey) {
    if (!w || !w.current) {
      setText("reading-condition", "The instrument is unresponsive.");
      setText("reading-sub", "No reading was obtainable for this location. The sky is doing its own thing.");
      return;
    }
    const c = w.current;

    setText("reading-kicker", `Now, ${loc.name ? "in " + loc.name : "at your coordinates"}.`);
    setText("big-temp", fmtInt(c.temperature_2m));
    const cond = WMO_TEXT[c.weather_code] || MOODS[moodKey].label;
    setText("reading-condition", `${cond}. Feels like ${fmtInt(c.apparent_temperature)}°C.`);
    setText("reading-sub", this.narrate(moodKey, c));

    // dials
    setText("d-sky", fmtInt(c.cloud_cover) + "%");
    bar("b-sky", c.cloud_cover);

    setText("d-humidity", fmtInt(c.relative_humidity_2m) + "%");
    bar("b-humidity", c.relative_humidity_2m);

    setText("d-wind", fmtInt(c.wind_speed_10m));
    setText("d-wind-dir", windDir(c.wind_direction_10m));
    bar("b-wind", clamp(c.wind_speed_10m * 2, 2, 100));

    const uv = c.uv_index != null ? c.uv_index : 0;
    setText("d-light", uv.toFixed(1));
    bar("b-light", uv * 10);

    // hours sparkline
    if (w.hourly && w.hourly.time && w.hourly.temperature_2m) {
      const now = Date.now();
      const startIdx = w.hourly.time.findIndex(t => new Date(t).getTime() >= now - 3600000);
      const from = Math.max(0, startIdx);
      const times = w.hourly.time.slice(from, from + 13);
      const temps = w.hourly.temperature_2m.slice(from, from + 13);
      setText("hours-min", Math.round(Math.min(...temps)) + "°");
      setText("hours-max", Math.round(Math.max(...temps)) + "°");
      drawHours($("hours"), times, temps);
    }

    if (w.daily) {
      setText("sunrise", fmtTime(w.daily.sunrise?.[0]));
      setText("sunset",  fmtTime(w.daily.sunset?.[0]));
    }
  }

  narrate(key, c) {
    const wind = Math.round(c.wind_speed_10m);
    const cloud = Math.round(c.cloud_cover);
    const map = {
      clear:    `The sky is empty. Cloud cover ${cloud}%. Wind ${wind} km/h, barely noticed.`,
      partly:   `Clouds drift in pieces. ${cloud}% cover, ${wind} km/h of wind rearranging them.`,
      overcast: `A uniform ceiling. ${cloud}% cover, light filtered and grey.`,
      fog:      `Visibility is short. The air is wearing a soft blanket.`,
      drizzle:  `A thin rain, almost polite. ${wind} km/h of wind to carry it sideways.`,
      rain:     `Proper rain. ${cloud}% cloud cover, ${wind} km/h of wind on its way through.`,
      snow:     `Snow is arriving. Cloud cover ${cloud}%, cold steady wind at ${wind} km/h.`,
      storm:    `Thunder somewhere overhead. ${cloud}% cover, ${wind} km/h and rising.`,
      night:    `The sky is dark. Cloud cover ${cloud}%, wind ${wind} km/h. Stars where clouds allow.`,
    };
    return map[key] || `Cloud ${cloud}%, wind ${wind} km/h.`;
  }

  configureSky(weather, mood, moodKey) {
    const c = weather?.current || {};
    const isDay = c.is_day == null ? true : !!c.is_day;
    const precip = ["drizzle","rain","snow","storm"].includes(moodKey);
    const snow = moodKey === "snow";
    // day progress from sunrise/sunset for the sun position
    let sunPos = 0.7, dayProgress = 0.5;
    if (weather?.daily?.sunrise?.[0] && weather?.daily?.sunset?.[0]) {
      const sr = new Date(weather.daily.sunrise[0]).getTime();
      const ss = new Date(weather.daily.sunset[0]).getTime();
      const now = Date.now();
      if (isDay) {
        dayProgress = clamp((now - sr) / Math.max(1, ss - sr), 0, 1);
        sunPos = lerp(0.12, 0.92, dayProgress);
      } else {
        sunPos = 0.2 + (Math.sin(now / 3_600_000) * 0.5 + 0.5) * 0.6;
        dayProgress = 0.5;
      }
    }
    this.sky.setState({
      isDay,
      palette: mood.palette,
      cloudCover: c.cloud_cover ?? 35,
      windSpeed: c.wind_speed_10m ?? 8,
      precip,
      snow,
      sunPos,
      dayProgress,
    });
    this.sky.start();
  }

  paintPlate(p, mood, moodKey) {
    const loader = $("plate-loader");
    if (!p) {
      if (loader) loader.classList.add("is-done");
      setText("plate-title", "No plate today.");
      setText("plate-artist", "The gallery is quiet.");
      setText("plate-date", "");
      return;
    }
    setText("plate-title", p.title);
    setText("plate-artist", p.artist);
    setText("plate-date", p.date);
    setText("plate-mood", mood.label.replace(/\.$/, "").toLowerCase());
    setText("plate-credit", `${p.medium ? p.medium + ". " : ""}From the public collection of the Art Institute of Chicago.`);
    const link = $("plate-link");
    if (link) link.href = `https://www.artic.edu/artworks/${p.id}`;

    const img = $("plate-img");
    img.alt = `${p.title} — ${p.artist}`;
    img.addEventListener("load", () => {
      img.classList.add("is-ready");
      if (loader) loader.classList.add("is-done");
    }, { once: true });
    img.addEventListener("error", () => {
      if (loader) loader.classList.add("is-done");
    }, { once: true });
    img.src = p.image;

    // pull quote drawn from medium / date if possible
    const year = (p.date.match(/\d{4}/) || [""])[0];
    if (year) {
      setText("plate-pull", `Painting catches the weather of a single afternoon in ${year} and refuses to let it pass.`);
    }
  }

  paintCosmos(apod) {
    const loader = $("cosmos-loader");
    if (!apod) {
      if (loader) loader.classList.add("is-done");
      setText("cosmos-title", "The sky above the sky.");
      setText("cosmos-body",  "NASA's feed is quiet for the moment. Try again in a few minutes — or forgive the machine and read on.");
      return;
    }
    setText("cosmos-title", apod.title || "—");
    setText("cosmos-body",  apod.explanation || "");
    setText("cosmos-credit", apod.copyright ? `© ${apod.copyright.trim()} / NASA APOD` : "© NASA / APOD");

    const img   = $("cosmos-img");
    const video = $("cosmos-video");

    if (apod.media_type === "video") {
      // many APOD videos are YouTube/Vimeo iframes → use thumbnail_url if present, otherwise hide and just show text
      if (apod.thumbnail_url) {
        img.style.display = "block";
        img.addEventListener("load", () => { img.classList.add("is-ready"); loader?.classList.add("is-done"); }, { once: true });
        img.src = apod.thumbnail_url;
      } else {
        loader?.classList.add("is-done");
      }
    } else {
      img.style.display = "block";
      img.addEventListener("load", () => { img.classList.add("is-ready"); loader?.classList.add("is-done"); }, { once: true });
      img.addEventListener("error", () => { loader?.classList.add("is-done"); }, { once: true });
      img.src = apod.hdurl || apod.url;
    }
  }

  paintPostscript(note, loc) {
    if (!note) return;
    // Add a gentle ending if missing
    let t = note.trim();
    if (!/[.?!]$/.test(t)) t += ".";
    setText("ps-text", t);
  }

  reveal() {
    document.body.classList.remove("is-loading");
    document.body.classList.add("is-loaded");
    const c = document.getElementById("curtain");
    if (c) {
      c.style.transition = "transform 1s, opacity .6s";
      c.style.opacity = "0";
      c.style.transform = "translateY(-100%)";
      c.style.pointerEvents = "none";
      setTimeout(() => c.remove(), 1200);
    }
  }

  initScrollReveals() {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }
    }, { threshold: 0.15 });
    document.querySelectorAll(".section, .reading__lead, .reading__dials, .reading__hours, .plate__figure, .plate__pull, .cosmos__figure, .cosmos__text, .postscript__note").forEach(el => {
      el.classList.add("in-view-fade");
      io.observe(el);
    });
  }
}

const delay = (ms) => new Promise(r => setTimeout(r, ms));

// -----------------------------------------------------------------
// 11. Go.
// -----------------------------------------------------------------
window.addEventListener("DOMContentLoaded", () => {
  const obs = new Observatory();
  obs.start().catch((e) => {
    console.error("observatory crashed:", e);
    // still unveil so the user sees something
    obs.reveal();
  });
});
