// The whole picture is a pure function of (itinerary, time):
//   buildTimeline(stops) -> timeline
//   frameAt(timeline, t)  -> camera + progress at second t
//   draw(ctx, W, H, timeline, frame, options)
// Preview, PNG export and video export all call the same draw().
import { geoOrthographic, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import { rankAmong } from './data/spread.js';
import landTopo from 'world-atlas/land-50m.json';
import landCoarseTopo from 'world-atlas/land-110m.json';
import { rivals } from './data/rivals.js';
import {
  EARTH_KM, EARTH_ROUND_KM, clamp, lerp, smooth, easeInOut,
  vec, lonLat, angle, normalize, slerp, camera,
} from './geo.js';

// Land outlines as flat [x, y, z, x, y, z, ...] unit vectors, converted once.
// Drawing them is then three dot products per point, far cheaper than a general projection.
// Coarse outlines are only for dragging the globe by hand; playback and stills use the
// fine ones throughout, so the coastline never changes detail mid-animation.
// Axes of the picture plane for a camera looking at `center`: [east, north].
function planeAxes(center) {
  const [lon, lat] = lonLat(center).map((d) => (d * Math.PI) / 180);
  return [
    [-Math.sin(lon), Math.cos(lon), 0],
    [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)],
  ];
}

// Which way a ring turns when seen from above `center` (sign of its area in a stereographic
// projection, where the point opposite `center` is at infinity). The sign flips exactly when
// the ring encloses that opposite point.
function turning(pts, center) {
  const [e, n] = planeAxes(center);
  let sum = 0, px = 0, py = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const a = pts[i], b = pts[i + 1], c = pts[i + 2];
    const k = 1 / Math.max(1e-12, 1 + a * center[0] + b * center[1] + c * center[2]);
    const x = (a * e[0] + b * e[1]) * k, y = (a * n[0] + b * n[1] + c * n[2]) * k;
    if (i) sum += px * y - x * py;
    px = x; py = y;
  }
  return Math.sign(sum);
}

const toRings = (topo) => feature(topo, topo.objects.land).features
  .flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
  .flat()
  .map((ring) => {
    const pts = Float32Array.from(ring.flatMap(([lon, lat]) => vec(lon, lat)));
    const mid = [0, 0, 0];
    for (let i = 0; i < pts.length; i += 3) { mid[0] += pts[i]; mid[1] += pts[i + 1]; mid[2] += pts[i + 2]; }
    const centre = normalize(mid);
    let reach = 1; // cosine of the angle from the middle to the farthest point of the ring
    for (let i = 0; i < pts.length; i += 3) reach = Math.min(reach, pts[i] * centre[0] + pts[i + 1] * centre[1] + pts[i + 2] * centre[2]);
    return { pts, centre, reach, sign: turning(pts, centre) }; // its normal turning, seen from its own middle
  });
const graticule = geoGraticule10();
const landFine = toRings(landTopo);
const landCoarse = toRings(landCoarseTopo);

// Is this point of the globe on land? Counts the rings that enclose it (lakes cancel out).
function onLand(landRings, v) {
  const opposite = [-v[0], -v[1], -v[2]];
  let inside = false;
  for (const ring of landRings) {
    if (v[0] * ring.centre[0] + v[1] * ring.centre[1] + v[2] * ring.centre[2] < ring.reach - 1e-6) continue;
    if (turning(ring.pts, opposite) !== ring.sign) inside = !inside;
  }
  return inside;
}

function traceLand(ctx, landRings, center, cx, cy, R) {
  const [[ex, ey], [nx, ny, nz]] = planeAxes(center);
  const [vx, vy, vz] = center;
  ctx.beginPath();
  for (const { pts: ring } of landRings) {
    let front = false;
    for (let i = 0; i < ring.length; i += 3) {
      if (ring[i] * vx + ring[i + 1] * vy + ring[i + 2] * vz > 0) { front = true; break; }
    }
    if (!front) continue;
    let wasBehind = false, lastAngle = 0;
    for (let i = 0; i < ring.length; i += 3) {
      const a = ring[i], b = ring[i + 1], c = ring[i + 2];
      let x = a * ex + b * ey, y = a * nx + b * ny + c * nz;
      const behind = a * vx + b * vy + c * vz < 0;
      if (behind) { // behind the globe: slide the point onto the edge
        const k = 1 / (Math.hypot(x, y) || 1);
        x *= k; y *= k;
        const angle = Math.atan2(-y, x);
        if (wasBehind) { // stay on the edge between two hidden points instead of cutting across the face
          let turn = angle - lastAngle;
          if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
          if (Math.abs(turn) > 0.04) { ctx.arc(cx, cy, R, lastAngle, angle, turn < 0); lastAngle = angle; continue; }
        }
        lastAngle = angle;
      }
      wasBehind = behind;
      i ? ctx.lineTo(cx + x * R, cy - y * R) : ctx.moveTo(cx + x * R, cy - y * R);
    }
    ctx.closePath();
  }
  // A landmass that wraps around the far side of the globe comes out inside-out after the
  // slide above, which would swap land and sea. So check the finished outline against the
  // truth at a few spots facing the camera, and turn the whole disc over if most disagree.
  let wrong = 0;
  const spots = [[0, 0], [0.45, 0.3], [-0.45, 0.3], [0.3, -0.45], [-0.3, -0.45]];
  for (const [x, y] of spots) {
    const z = Math.sqrt(1 - x * x - y * y);
    const v = [vx * z + ex * x + nx * y, vy * z + ey * x + ny * y, vz * z + nz * y];
    if (ctx.isPointInPath(cx + x * R, cy - y * R, 'evenodd') !== onLand(landRings, v)) wrong++;
  }
  if (wrong * 2 > spots.length) { ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 0, Math.PI * 2); } // even-odd fill swaps it back
}

const INTRO = 1.8;     // establishing shot: push in on the first city
const PAUSE = 0.4;     // pause on arrival
const OUT_MOVE = 2.2;  // pull back to the overview while the stamps land
const OUT_HOLD = 4.2;  // hold on the final poster
// Short hops zoom in only this far, so the globe always stays a globe on its background
// instead of filling the frame on one flight and shrinking back on the next.
const MAX_ZOOM = 1.4;

export const THEMES = {
  day: {
    bg: ['#F4F7F9', '#D5E0E9'], ocean: ['#FFFFFF', '#DEE7EE'], land: '#B4C2D0', grat: 'rgba(20,33,61,.07)',
    ink: '#14213D', sub: 'rgba(20,33,61,.58)', route: '#1F4FD8', head: '#FF6B1A', halo: '#F1F5F8',
    rim: 'rgba(20,33,61,.20)', glow: 'rgba(255,255,255,.9)', drop: 'rgba(20,33,61,.22)',
    inks: ['#1F4FD8', '#C8402A', '#14213D', '#0E7C6B'],
  },
  night: {
    bg: ['#141C42', '#060919'], ocean: ['#1D2859', '#0B1030'], land: '#394A8C', grat: 'rgba(255,255,255,.06)',
    ink: '#F6F1E7', sub: 'rgba(246,241,231,.6)', route: '#FFCF87', head: '#FFFFFF', halo: '#0B1030',
    rim: 'rgba(0,0,10,.45)', glow: 'rgba(110,140,255,.35)', drop: 'rgba(0,0,0,0)',
    inks: ['#FFCF87', '#FF9C7C', '#F6F1E7', '#9ADBCB'],
  },
};

// Route colours people can pick: each has a version for the light and the dark poster.
export const ROUTES = {
// Soft tones, drawn slightly see-through over a wider haze of the same colour.
// (The keys are older than the hues: saved trips and shared links still use them.)
  blue: { day: '#5B9BF0', night: '#A9CCFF' },   // misty blue
  purple: { day: '#9B8AFB', night: '#C9BDFF' }, // lavender
  red: { day: '#F27FA5', night: '#FFB3CC' },    // berry pink
  peach: { day: '#FF9B7A', night: '#FFC2A8' },
  gold: { day: '#E8B93C', night: '#FFE08A' },   // butter
  green: { day: '#7DB88F', night: '#B5E3C0' },  // matcha
  ink: { day: '#3A4560', night: '#F6F1E7' },
};
const themed = (theme, color) => {
  const base = THEMES[theme] || THEMES.day;
  const route = ROUTES[color]?.[theme === 'night' ? 'night' : 'day'];
  return route ? { ...base, route } : base;
};

const FONT = "'Archivo Variable', 'PingFang TC', 'Noto Sans TC', system-ui, sans-serif";
function font(ctx, weight, size, stretch = 'normal') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  if ('fontStretch' in ctx) ctx.fontStretch = stretch;
}
const nf = new Intl.NumberFormat('en-US');

// ---------------------------------------------------------------- timeline

export function buildTimeline(stops, { fair = false } = {}) {
  const pts = stops.map((s) => vec(s.lon, s.lat));
  const legs = [];
  const seen = new Map(); // same city pair flown again -> fly a little higher
  // running tallies for the live counters: what has been reached by the end of each leg
  const countries = new Set(), cities = new Set();
  const reach = (stop) => { countries.add(stop.cc); cities.add(stop.name + '|' + stop.cc); };
  const tallies = (journeys) => ({ countries: countries.size, cities: cities.size, journeys });
  if (stops.length) reach(stops[0]);
  const start = tallies(0);
  let t = INTRO, km = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = angle(pts[i - 1], pts[i]);
    if (d < 1e-4) continue;
    const ground = stops[i].mode === 'ground';
    const pair = [stops[i - 1], stops[i]].map((s) => s.name + s.cc).sort().join('>');
    const repeat = seen.get(pair) || 0;
    seen.set(pair, repeat + 1);
    const dur = 0.9 + 1.5 * Math.sqrt(Math.min(d, 2) / 2);
    const before = legs.length ? legs[legs.length - 1].after : start;
    reach(stops[i]);
    legs.push({
      before, after: tallies(legs.length + 1),
      from: i - 1, to: i, a: pts[i - 1], b: pts[i], d, ground, t0: t, dur,
      km0: km, km: d * EARTH_KM,
      h: ground ? 0.003 : Math.min(0.32, 0.035 + d * 0.1) * (1 + repeat * 0.22),
      zoom: clamp(0.5 / Math.sin(Math.min(d, 1.5) / 2), 1, MAX_ZOOM),
    });
    km += d * EARTH_KM;
    t += dur + PAUSE;
  }

  // Overview: look at the middle of everything visited, zoomed to fit.
  const sum = pts.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]);
  let overview = pts.length && Math.hypot(...sum) > 0.05 ? normalize(sum) : pts[0] || vec(121.5, 25);
  if (fair && pts.length > 1) {
    // The middle of everything weighs a region by how many stops it has, so one far trip ends up on the rim of the
    // globe with its names unreadable. Step toward whichever stop is farthest, less each time: this settles on the
    // view whose farthest stop is as near the middle as it can be.
    for (let i = 1; i <= 80; i++) {
      const far = pts.reduce((best, p) => (angle(p, overview) > angle(best, overview) ? p : best), pts[0]);
      overview = normalize([0, 1, 2].map((k) => overview[k] + (far[k] - overview[k]) / (i + 1)));
    }
  }
  const spread = Math.max(0.05, ...pts.map((p) => angle(p, overview)));
  const overviewZoom = clamp(0.78 / Math.sin(Math.min(spread, 1.5)), 1, MAX_ZOOM);

  const cityKeys = new Set(stops.map((s) => s.name + '|' + s.cc));
  return {
    stops, pts, legs, overview, overviewZoom, start,
    tOut: t, still: t + OUT_MOVE, total: t + OUT_MOVE + OUT_HOLD,
    stats: {
      km, legs: legs.length, cities: cityKeys.size,
      countries: new Set(stops.map((s) => s.cc)).size,
      allAir: legs.every((l) => !l.ground),
      far: stops.slice(1).reduce((best, st) => {
        const rad = Math.PI / 180, a = stops[0], h = Math.sin((st.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(st.lat * rad) * Math.sin((st.lon - a.lon) * rad / 2) ** 2;
        const d = 2 * 6371 * Math.asin(Math.sqrt(h));
        return d > best.km ? { km: d, stop: st } : best;
      }, { km: 0, stop: null }),
    },
  };
}

export function frameAt(tl, t) {
  return { ...cameraAt(tl, t), t };
}

function cameraAt(tl, t) {
  const { legs } = tl;
  if (!legs.length) {
    return { center: tl.overview, zoom: tl.overviewZoom, leg: -1, p: 0, km: 0, hud: 1, arrive: 1, out: Infinity };
  }
  if (t >= tl.tOut) {
    const last = legs[legs.length - 1];
    const q = smooth(clamp((t - tl.tOut) / OUT_MOVE));
    let center = slerp(last.b, tl.overview, q);
    const hold = clamp((t - tl.still) / OUT_HOLD); // slow turn and push-in while holding
    if (hold > 0) { const [lon, lat] = lonLat(center); center = vec(lon + hold * 7, lat); }
    return {
      center, zoom: lerp(last.zoom, tl.overviewZoom, q) * (1 + 0.05 * hold),
      leg: legs.length, p: 1, km: tl.stats.km, hud: q, arrive: 1, out: t - tl.tOut,
    };
  }
  let i = 0;
  while (i + 1 < legs.length && legs[i + 1].t0 <= t) i++;
  const L = legs[i];
  if (t < L.t0) { // start wide and a little to the side, then settle on the first city
    const e = smooth(clamp(t / INTRO));
    const [lon0, lat0] = lonLat(L.a);
    return {
      center: slerp(vec(lon0 - 30, lat0 * 0.5), L.a, e), zoom: lerp(Math.min(0.9, L.zoom), L.zoom, e),
      leg: 0, p: 0, km: 0, hud: 0, arrive: 1, out: 0,
    };
  }
  const raw = clamp((t - L.t0) / L.dur);
  const p = easeInOut(raw);
  const camP = smooth(clamp(raw * 1.2)); // the camera leads, so the destination is revealed before the plane gets there
  const prevZoom = i ? legs[i - 1].zoom : L.zoom;
  const dip = 0.2 * Math.sin(Math.PI * raw) * clamp((L.d - 0.25) / 0.9); // long flights pull back mid-air
  return {
    center: slerp(L.a, L.b, camP),
    zoom: Math.max(0.94, lerp(prevZoom, L.zoom, smooth(clamp(raw / 0.6))) * (1 - dip)),
    leg: i, p, km: L.km0 + L.km * p, hud: 0, out: 0,
    arrive: clamp((t - L.t0 - L.dur) / PAUSE, -1, 1),
  };
}

// ---------------------------------------------------------------- drawing

// Gradients are the slow part of a frame and never change with the camera,
// so they are painted once per theme and size, then stamped (and scaled with zoom).
const SPRITE_R = 512, SPRITE = 1536;
const layerCache = new Map();
function paintLayers(theme, W, H) {
  const key = `${theme}:${W}x${H}`;
  if (layerCache.has(key)) return layerCache.get(key);
  const T = THEMES[theme] || THEMES.day;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const c = SPRITE / 2, R = SPRITE_R;
  const disc = (g, fill, r = R) => { g.fillStyle = fill; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); };

  const { cx, cy, R: baseR } = layout(W, H);
  const [sky, s] = make(W, H);
  const bg = s.createRadialGradient(cx, cy - baseR * 0.2, 0, cx, cy, Math.hypot(W, H) * 0.75);
  bg.addColorStop(0, T.bg[0]); bg.addColorStop(1, T.bg[1]);
  s.fillStyle = bg; s.fillRect(0, 0, W, H);

  const [under, g] = make(SPRITE, SPRITE);
  const glow = g.createRadialGradient(c, c, R * 0.96, c, c, R * 1.16);
  glow.addColorStop(0, T.glow); glow.addColorStop(1, T.glow.replace(/[\d.]+\)$/, '0)'));
  disc(g, glow, R * 1.16);
  const ocean = g.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.05, c, c, R);
  ocean.addColorStop(0, T.ocean[0]); ocean.addColorStop(1, T.ocean[1]);
  g.shadowColor = T.drop; g.shadowBlur = R * 0.2; g.shadowOffsetY = R * 0.1;
  disc(g, ocean);

  const [over, o] = make(SPRITE, SPRITE); // shading that makes it a ball rather than a disc
  const shade = o.createRadialGradient(c - R * 0.3, c - R * 0.35, R * 0.3, c, c, R);
  shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(0.75, 'rgba(0,0,0,0)'); shade.addColorStop(1, T.rim);
  disc(o, shade);

  const layers = { sky, under, over };
  layerCache.set(key, layers);
  return layers;
}

// A bare counter. Digits sit in equal-width cells so the number never jitters; when the value
// changes, only the digits that differ roll upwards into place, and the whole number lights up
// in the accent colour, swells a touch, then settles back to ink. `age` is seconds since the
// change, `lit` (0..1) forces the accent on (used while kilometres are counting up).
function rollNumber(ctx, x, base, room, prev, next, age, lit, T, u) {
  const accent = T.head === '#FFFFFF' ? T.route : T.head;
  let size = 62 * u;
  const measure = () => {
    font(ctx, 620, size);
    let dw = 0;
    for (let d = 0; d < 10; d++) dw = Math.max(dw, ctx.measureText(String(d)).width);
    const adv = [...next].map((ch) => (ch >= '0' && ch <= '9' ? dw : ctx.measureText(ch).width));
    return { adv, total: adv.reduce((a, b) => a + b, 0) };
  };
  let { adv, total } = measure();
  if (total > room) { size *= room / total; ({ adv, total } = measure()); }

  const f = age >= 0 ? 1 - (1 - clamp(age / 0.55)) ** 3 : 1;          // roll, ease-out
  const flash = Math.max(lit, age >= 0 ? (1 - clamp((age - 0.25) / 1.1)) ** 2 : 0);
  const pop = age >= 0 ? 0.09 * Math.sin(Math.PI * clamp(age / 0.5)) : 0;
  const alpha = ctx.globalAlpha;

  ctx.save();
  ctx.translate(x, base); ctx.scale(1 + pop, 1 + pop);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  const glyph = (ch, cx, dy, a) => {
    if (a <= 0.01) return;
    ctx.globalAlpha = alpha * a;
    ctx.strokeStyle = T.halo; ctx.lineWidth = 7 * u; ctx.strokeText(ch, cx, dy); // keeps it legible over the globe
    ctx.fillStyle = T.ink; ctx.fillText(ch, cx, dy);
    if (flash > 0.01) {
      ctx.globalAlpha = alpha * a * flash;
      ctx.shadowColor = accent; ctx.shadowBlur = (T.head === '#FFFFFF' ? 22 : 7) * u * flash; // a soft glow reads on navy, smudges on white
      ctx.fillStyle = accent; ctx.fillText(ch, cx, dy);
      ctx.shadowBlur = 0;
    }
  };
  let cx = 0;
  [...next].forEach((ch, i) => {
    const was = prev[prev.length - (next.length - i)] ?? '';
    const mid = cx + adv[i] / 2;
    if (f >= 1 || was === ch) glyph(ch, mid, 0, 1);
    else {
      ctx.save();
      ctx.beginPath(); ctx.rect(cx - 6 * u, -size * 0.92, adv[i] + 12 * u, size * 1.16); ctx.clip();
      if (was) glyph(was, mid, -f * size * 0.8, 1 - f);
      glyph(ch, mid, (1 - f) * size * 0.8, f);
      ctx.restore();
    }
    cx += adv[i];
  });
  ctx.restore();
  ctx.globalAlpha = alpha;
  return flash;
}

// A small airliner seen from above, nose pointing along `heading`.
const PLANE = [[1, 0], [0.72, 0.1], [0.22, 0.1], [-0.28, 0.9], [-0.5, 0.9], [-0.2, 0.1], [-0.68, 0.08], [-0.92, 0.4], [-1.06, 0.4], [-0.94, 0]];
function drawPlane(ctx, x, y, heading, size, fill, outline) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(heading); ctx.scale(size, size);
  ctx.beginPath();
  PLANE.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  [...PLANE].reverse().forEach(([px, py]) => ctx.lineTo(px, -py));
  ctx.closePath();
  if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = 0.22; ctx.strokeStyle = outline; ctx.stroke(); }
  ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
}

// Passport-style rubber stamps. Each is painted once (with worn patches where the ink
// did not take) and then stamped onto the frame. Design units: the stamp fits in 250 x 250.
const stampCache = new Map();
function stampSprite(kind, value, word, small, ink, u) {
  const key = [kind, value, word, small, ink, u].join('|');
  if (stampCache.has(key)) return stampCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(250 * u);
  const g = canvas.getContext('2d');
  g.translate(canvas.width / 2, canvas.height / 2); g.scale(u, u);
  g.strokeStyle = g.fillStyle = ink;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';

  const text = (str, y, weight, px, maxWidth, spacing = 0) => {
    font(g, weight, px);
    if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
    const w = g.measureText(str).width;
    if (w > maxWidth) font(g, weight, (px * maxWidth) / w);
    g.fillText(str, spacing / 2, y);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  };
  const arcText = (str, r, bottom) => { // letters set around a circle
    font(g, 600, 19);
    const gap = 5;
    const widths = [...str].map((ch) => g.measureText(ch).width + gap);
    const span = widths.reduce((a, b) => a + b, 0) / r;
    let acc = 0;
    [...str].forEach((ch, i) => {
      const along = (acc + widths[i] / 2) / r;
      g.save();
      g.rotate(bottom ? span / 2 - along : along - span / 2);
      g.fillText(ch, 0, bottom ? r : -r);
      g.restore();
      acc += widths[i];
    });
  };
  const frame = (trace, inset) => { // heavy outer line, fine inner line
    g.lineWidth = 5; g.beginPath(); trace(0); g.stroke();
    g.lineWidth = 1.8; g.beginPath(); trace(inset); g.stroke();
  };

  if (kind === 'circle') {
    frame((d) => g.arc(0, 0, 108 - d, 0, 7), 34);
    arcText(word, 91, false);
    arcText(small, 91, true);
    text(value, 3, 700, 70, 120);
  } else if (kind === 'oval') {
    frame((d) => g.ellipse(0, 0, 114 - d, 78 - d, 0, 0, 7), 9);
    text(word, -40, 600, 18, 150, 4);
    text(value, 2, 700, 58, 150);
    text(small, 42, 600, 16, 120, 3);
  } else if (kind === 'ticket') { // rectangle with clipped corners
    frame((d) => {
      const w = 110 - d, h = 72 - d, c = 16;
      [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]]
        .forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    }, 9);
    drawPlane(g, -66, -36, -0.5, 13, ink);
    text(word, -36, 600, 18, 110, 4);
    text(value, 4, 700, 58, 170);
    text(small, 44, 600, 16, 120, 3);
  } else {
    frame((d) => g.roundRect(-114 + d, -70 + d, 228 - 2 * d, 140 - 2 * d, 10 - d * 0.6), 9);
    text(word, -38, 600, 16, 186, 2.5);
    text(value, 3, 700, 56, 184);
    text(small, 42, 600, 16, 186, 2.5);
  }

  // worn ink: the same specks every time, so the still picture and the video match
  let seed = [...key].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.35 + rnd() * 0.65;
    g.beginPath(); g.arc((rnd() - 0.5) * 250, (rnd() - 0.5) * 250, 0.5 + rnd() * rnd() * 3.2, 0, 7); g.fill();
  }
  for (let i = 0; i < 5; i++) { // a few larger faded patches
    g.globalAlpha = 0.22;
    g.beginPath(); g.ellipse((rnd() - 0.5) * 220, (rnd() - 0.5) * 220, 18 + rnd() * 30, 8 + rnd() * 16, rnd() * 3, 0, 7); g.fill();
  }
  stampCache.set(key, canvas);
  return canvas;
}

function layout(W, H) {
  const u = Math.min(W, H) / 1080;
  if (H > W * 1.3) return { u, cx: W / 2, cy: H * 0.5, R: W * 0.44, shape: 'tall' };
  if (W > H * 1.3) return { u, cx: W * 0.64, cy: H * 0.5, R: H * 0.4, shape: 'wide' };
  return { u, cx: W * 0.56, cy: H * 0.53, R: W * 0.26, shape: 'square' };
}

// The point of the globe under canvas pixel (x, y) for a given frame, or null off the globe.
export function globeAt(W, H, fr, x, y) {
  const { cx, cy, R } = layout(W, H);
  const px = (x - cx) / (R * fr.zoom), py = -(y - cy) / (R * fr.zoom);
  const d = px * px + py * py;
  if (d > 0.94) return null; // the very edge is too foreshortened to aim at
  const z = Math.sqrt(1 - d);
  const [e, n] = planeAxes(fr.center);
  const c = fr.center;
  return lonLat([c[0] * z + e[0] * px + n[0] * py, c[1] * z + e[1] * px + n[1] * py, c[2] * z + n[2] * py]);
}

export function draw(ctx, W, H, tl, fr, { theme = 'day', name = '', year = '', moving = false, mark = '', markStyle = '', color = 'blue', line = 'solid', lang = 'zh', localNames = false, world = false, flatter = false, pulse = null } = {}) {
  const T = themed(theme, color);
  const { u, cx, cy, shape } = layout(W, H);
  const R = layout(W, H).R * fr.zoom;
  const cam = camera(fr.center);
  const [lon, lat] = lonLat(fr.center);
  const toScreen = (q, r = 1) => [cx + q[0] * R * r, cy - q[1] * R * r];

  ctx.save();
  ctx.setLineDash([]);
  ctx.lineJoin = ctx.lineCap = 'round';

  // sky, ocean and shading come from cached images (see paintLayers)
  const layers = paintLayers(theme, W, H);
  const k = R / SPRITE_R, half = (SPRITE / 2) * k;
  ctx.drawImage(layers.sky, 0, 0);
  ctx.drawImage(layers.under, cx - half, cy - half, SPRITE * k, SPRITE * k);

  const projection = geoOrthographic().translate([cx, cy]).scale(R).rotate([-lon, -lat]).clipAngle(90).precision(0);
  ctx.beginPath(); geoPath(projection, ctx)(graticule); ctx.strokeStyle = T.grat; ctx.lineWidth = 1.5 * u; ctx.stroke();
  traceLand(ctx, moving ? landCoarse : landFine, fr.center, cx, cy, R); ctx.fillStyle = T.land; ctx.fill('evenodd');
  ctx.drawImage(layers.over, cx - half, cy - half, SPRITE * k, SPRITE * k);

  // ---- routes
  const tracePath = (L, p, lift, from = 0) => {
    const n = Math.max(16, Math.ceil(L.d * 56));
    const steps = Math.max(1, Math.ceil(n * p));
    let pen = false;
    ctx.beginPath();
    for (let i = Math.floor(n * from); i <= steps; i++) {
      const s = Math.max(from, Math.min(p, i / n));
      const r = 1 + lift * L.h * Math.sin(Math.PI * s);
      const q = cam(slerp(L.a, L.b, s));
      const visible = q[2] > 0 || (q[0] * q[0] + q[1] * q[1]) * r * r > 1;
      if (!visible) { pen = false; continue; }
      const [x, y] = toScreen(q, r);
      pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      pen = true;
    }
  };

  const done = (i) => (i < fr.leg ? 1 : i === fr.leg ? fr.p : 0);
  tl.legs.forEach((L, i) => { // shadows on the surface
    const p = done(i);
    if (!p || L.ground) return;
    tracePath(L, p, 0);
    ctx.strokeStyle = T.rim; ctx.globalAlpha = 0.5; ctx.lineWidth = 2.5 * u; ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // ---- stops
  const visited = new Set();
  if (tl.stops.length) visited.add(0);
  tl.legs.forEach((L, i) => { if (done(i) > 0) visited.add(L.from); if (done(i) >= 1) visited.add(L.to); });
  const dots = [];
  visited.forEach((i) => {
    const q = cam(tl.pts[i]);
    if (q[2] <= 0.02) return;
    const [x, y] = toScreen(q);
    dots.push({ i, x, y, z: q[2] });
    if (pulse !== null && i === 0) { // the waiting start: two rings breathe out from it, and the dot is larger
      for (const k of [pulse, (pulse + 0.5) % 1]) {
        ctx.beginPath(); ctx.arc(x, y, (16 + 120 * k) * u, 0, 7);
        ctx.globalAlpha = 0.6 * (1 - k); ctx.lineWidth = 5 * u; ctx.strokeStyle = T.route; ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.beginPath(); ctx.arc(x, y, 20 * u, 0, 7); ctx.fillStyle = T.halo; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 13 * u, 0, 7); ctx.fillStyle = T.route; ctx.fill();
      return;
    }
    ctx.beginPath(); ctx.arc(x, y, 7 * u, 0, 7); ctx.fillStyle = T.halo; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 4 * u, 0, 7); ctx.fillStyle = T.route; ctx.fill();
  });

  // ---- arcs
  tl.legs.forEach((L, i) => {
    const p = done(i);
    if (!p) return;
    const current = i === fr.leg;
    tracePath(L, p, 1);
    if (!L.ground) { // the haze stays unbroken under a dashed line
      ctx.strokeStyle = T.route; ctx.globalAlpha = theme === 'night' ? 0.2 : 0.16; ctx.lineWidth = 12 * u; ctx.stroke();
    }
    // overland legs are dots; flights are solid or dashed, as chosen
    ctx.setLineDash(L.ground ? [0.1 * u, 10 * u] : line === 'dash' ? [13 * u, 11 * u] : []);
    ctx.strokeStyle = T.route; ctx.globalAlpha = current || fr.hud > 0 ? 0.9 : 0.68;
    ctx.lineWidth = (L.ground ? 5 : 3.6) * u; ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;

    if (current && fr.p < 1) { // the traveller
      const at = (t) => {
        const r = 1 + L.h * Math.sin(Math.PI * t);
        const q = cam(slerp(L.a, L.b, t));
        return { q, r, xy: toScreen(q, r), seen: q[2] > 0 || (q[0] * q[0] + q[1] * q[1]) * r * r > 1 };
      };
      const here = at(p);
      if (!here.seen) return;
      const [x, y] = here.xy;
      if (L.ground) {
        ctx.beginPath(); ctx.arc(x, y, 9 * u, 0, 7); ctx.fillStyle = T.head; ctx.fill();
        return;
      }
      for (const [tail, alpha] of [[0.16, 0.3], [0.07, 0.9]]) { // bright wake behind the plane
        tracePath(L, p, 1, Math.max(0, p - tail));
        ctx.strokeStyle = T.head; ctx.globalAlpha = alpha; ctx.lineWidth = 5 * u; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const [bx, by] = p > 0.02 ? at(p - 0.02).xy : at(p + 0.02).xy;
      const heading = p > 0.02 ? Math.atan2(y - by, x - bx) : Math.atan2(by - y, bx - x);
      const size = 24 * u * (1 + 0.3 * Math.sin(Math.PI * p)); // nearer the viewer at the top of the arc
      if (here.q[2] > 0) { // its shadow on the ground
        const [sx, sy] = toScreen(here.q);
        ctx.globalAlpha = 0.6; drawPlane(ctx, sx, sy, heading, size * 0.8, T.rim); ctx.globalAlpha = 1;
      }
      drawPlane(ctx, x, y, heading, size, T.head, T.halo);
    }
  });

  // arrival ripple
  const cur = tl.legs[fr.leg];
  if (cur && fr.arrive > 0 && fr.arrive < 1) {
    const q = cam(cur.b);
    if (q[2] > 0) {
      const [x, y] = toScreen(q);
      ctx.beginPath(); ctx.arc(x, y, (8 + 34 * fr.arrive) * u, 0, 7);
      ctx.strokeStyle = T.head; ctx.globalAlpha = 1 - fr.arrive; ctx.lineWidth = 3 * u; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // ---- city labels
  const labelSize = 27 * u;
  font(ctx, 600, labelSize);
  ctx.textBaseline = 'middle';
  const boxes = [];
  const label = (dot, alpha) => {
    const stop = tl.stops[dot.i];
    const text = (localNames && lang === 'zh' && stop.zh) || stop.name;
    const w = ctx.measureText(text).width;
    // Beside the dot if there is room; else a little above or below, so a city near another keeps its name.
    const lift = labelSize * 1.05;
    for (const [side, dy] of [[1, 0], [-1, 0], [1, -lift], [1, lift], [-1, -lift], [-1, lift]]) {
      const x = side > 0 ? dot.x + 14 * u : dot.x - 14 * u - w, y = dot.y + dy;
      const box = [x - 6 * u, y - labelSize * 0.7, x + w + 6 * u, y + labelSize * 0.7];
      if (box[0] < 8 * u || box[2] > W - 8 * u) continue;
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      ctx.globalAlpha = alpha * clamp(dot.z * 4);
      ctx.lineWidth = 7 * u; ctx.strokeStyle = T.halo; ctx.strokeText(text, x, y);
      ctx.fillStyle = T.ink; ctx.fillText(text, x, y);
      ctx.globalAlpha = 1;
      return;
    }
  };
  const byIndex = new Map(dots.map((d) => [d.i, d]));
  if (cur && fr.hud < 1) { // while travelling: only the two ends of this leg
    const a = byIndex.get(cur.from), b = byIndex.get(cur.to);
    if (a) label(a, 1 - fr.hud);
    if (b && fr.p >= 1) label(b, 1 - fr.hud);
  } else if (!cur && fr.hud < 1 && byIndex.get(0)) label(byIndex.get(0), 1);
  if (fr.hud > 0) { // overview: every city once, most visited first
    boxes.length = 0;
    const count = new Map(), first = new Map();
    dots.forEach((d) => {
      const k = tl.stops[d.i].name + '|' + tl.stops[d.i].cc;
      count.set(k, (count.get(k) || 0) + 1);
      if (!first.has(k)) first.set(k, d);
    });
    [...first.entries()].sort((a, b) => count.get(b[0]) - count.get(a[0])).forEach(([, d]) => label(d, fr.hud));
  }

  // ---- words
  const m = 76 * u;
  ctx.textBaseline = 'alphabetic';
  if (name) { // the traveller's name leads the poster; shrink only if it would run off the page
    ctx.fillStyle = T.ink; font(ctx, 650, 48 * u);
    const room = (shape === 'wide' ? 620 : 430) * u, w = ctx.measureText(name).width;
    if (w > room) font(ctx, 650, (48 * u * room) / w);
    ctx.fillText(name, m, m + 34 * u);
  } else {
    ctx.fillStyle = T.sub; font(ctx, 500, 34 * u);
    ctx.fillText('Travel year', m, m + 30 * u);
  }
  const yearSize = (shape === 'square' ? 112 : 150) * u;
  ctx.fillStyle = T.ink; font(ctx, 700, yearSize, 'expanded');
  ctx.fillText(String(year), m - 6 * u, m + 34 * u + yearSize * 0.9);

  const s = tl.stats;
  const bottom = H - m;
  if (s.legs && fr.hud < 1) { // live tally: flip counters along the bottom, the route above them
    const fade = 1 - fr.hud;
    const now = fr.t ?? Infinity;
    const wide = shape === 'wide';
    const cols = wide ? 2 : 4;
    const colW = wide ? 236 * u : (W - 2 * m + 16 * u) / 4;
    const cardW = colW - 28 * u, cardH = 84 * u, rowH = cardH + 78 * u;
    const rows = 4 / cols;
    const leg = cur || tl.legs[0];
    const landed = (L) => L.t0 + L.dur;

    // value now, value before the last change, and when that change happened
    const tally = (key) => {
      let value = tl.start[key], old = value, at = -Infinity;
      for (const L of tl.legs) {
        if (landed(L) > now) break;
        if (L.after[key] !== value) { old = value; value = L.after[key]; at = landed(L); }
      }
      return { value, old, at };
    };
    const counters = [
      ['Countries', tally('countries')],
      ['Cities', tally('cities')],
      [s.allAir ? 'Flights' : 'Journeys', tally('journeys')],
      ['Kilometres', null],
    ];
    counters.forEach(([word, c], i) => {
      const x = m + (i % cols) * colW;
      const y = bottom - cardH - (rows - 1 - Math.floor(i / cols)) * rowH;
      ctx.globalAlpha = fade;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = T.sub; font(ctx, 500, 25 * u);
      ctx.fillText(word, x + 2 * u, y - 14 * u);

      let plus = '', since = Infinity, flash;
      const base = y + 62 * u;
      if (c) {
        const age = now - c.at;
        flash = rollNumber(ctx, x, base, cardW, String(c.old), String(c.value), c.value !== c.old ? age : -1, 0, T, u);
        if (c.value !== c.old) { plus = `+${c.value - c.old}`; since = age; }
      } else { // distance counts up through the flight, glowing while it does
        let lit = 0;
        for (const L of tl.legs) lit = Math.max(lit, clamp((now - L.t0) / 0.3) * (1 - clamp((now - landed(L)) / 0.7)));
        const text = nf.format(Math.round(fr.km));
        flash = rollNumber(ctx, x, base, cardW, text, text, -1, lit, T, u);
        if (cur) { plus = `+${nf.format(Math.round(cur.km))}`; since = now - cur.t0; }
      }
      // a hairline under each number; the accent runs along it when the number changes
      const ruleY = y + cardH - 4 * u;
      ctx.globalAlpha = fade * 0.22; ctx.strokeStyle = T.ink; ctx.lineWidth = 2 * u;
      ctx.beginPath(); ctx.moveTo(x, ruleY); ctx.lineTo(x + cardW, ruleY); ctx.stroke();
      if (flash > 0.01) {
        const sweep = c ? 1 - (1 - clamp((now - c.at) / 0.5)) ** 3 : 1;
        ctx.globalAlpha = fade * flash; ctx.strokeStyle = T.head === '#FFFFFF' ? T.route : T.head; ctx.lineWidth = 3 * u;
        ctx.beginPath(); ctx.moveTo(x, ruleY); ctx.lineTo(x + cardW * sweep, ruleY); ctx.stroke();
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      const hold = c ? 1.3 : cur ? cur.dur + 0.5 : 0; // how long the "+1" stays
      if (plus && since >= 0 && since < hold) {
        const rise = 1 - (1 - clamp(since / 0.35)) ** 3;
        ctx.globalAlpha = fade * rise * clamp((hold - since) / 0.35);
        ctx.fillStyle = T.head === '#FFFFFF' ? T.route : T.head; font(ctx, 650, 27 * u);
        ctx.fillText(plus, x + 2 * u, y - 46 * u + (1 - rise) * 16 * u); // rises into place above the label
      }
    });

    if (cur) { // "Taipei → Tokyo"
      const y = bottom - cardH - (rows - 1) * rowH - 104 * u;
      ctx.globalAlpha = fade;
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = T.ink; font(ctx, 600, 42 * u);
      ctx.fillText(`${tl.stops[cur.from].name} → ${tl.stops[cur.to].name}`, m, y);
      ctx.fillStyle = T.sub; font(ctx, 500, 27 * u);
      const step = `${cur.ground ? 'Overland' : 'Flight'} ${fr.leg + 1} of ${s.legs}`;
      if (wide) ctx.fillText(step, m, y - 56 * u);
      else { ctx.textAlign = 'right'; ctx.fillText(step, W - m, y); ctx.textAlign = 'left'; }
    }
    ctx.globalAlpha = 1;
  }
  if (s.legs) { // the distance leaderboard: you climb past rivals as the kilometres add up
    const accent = T.head === '#FFFFFF' ? T.route : T.head;
    const km = fr.out > 0 ? s.km : fr.km;
    const fmt = (v) => (v < 1 ? `${v * 1000 < 100 ? Math.round(v * 1000) : nf.format(Math.round(v * 1000))} m` : `${v < 100 ? Math.round(v * 10) / 10 : nf.format(Math.round(v))} km`);
    // where you stand, as a position between two rivals; it lingers mid-gap and crosses quickly
    let below = -1;
    while (below + 1 < rivals.length && rivals[below + 1].km <= km) below++;
    const lo = below < 0 ? 0 : rivals[below].km, hi = rivals[below + 1]?.km;
    // measured on a log scale, since neighbours can be fifty times apart
    const tt = !hi ? 0.5 : lo > 0 ? Math.log(km / lo) / Math.log(hi / lo) : km / hi, xx = 2 * tt - 1;
    const pos = below + 0.5 + 0.5 * Math.sign(xx) * Math.abs(xx) ** 5;

    const wide = shape === 'wide';
    const rowH = 48 * u, reach = shape === 'tall' ? 2.5 : 1.9;
    const x1 = wide ? m + 452 * u : W - m;
    const cy = wide ? 404 * u : m + (shape === 'tall' ? 150 : 108) * u;
    const row = (y, name, dist, color, weight, size, a) => {
      if (a <= 0.01) return;
      ctx.globalAlpha = a; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.strokeStyle = T.halo; ctx.lineWidth = 6 * u; ctx.fillStyle = color;
      font(ctx, weight, size);
      ctx.strokeText(dist, x1, y); ctx.fillText(dist, x1, y);
      ctx.strokeText(name, x1 - 192 * u, y); ctx.fillText(name, x1 - 192 * u, y);
    };
    rivals.forEach((r, i) => {
      const d = i - pos, g = d + 0.5 * Math.tanh(d * 6); // leaves a row free for you in the middle
      const a = clamp((Math.abs(g) - 0.45) / 0.4) * clamp((reach - Math.abs(g)) / 0.7);
      row(cy - g * rowH, r.name[lang], fmt(r.km), d > 0 ? T.ink : T.sub, 500, 27 * u, a * (d > 0 ? 0.9 : 0.7));
    });
    const rank = rivals.length - below; // 1 = further than everyone
    row(cy, world ? (lang === 'zh' ? '你' : 'You') : lang === 'zh' ? `第 ${rank} 名　你` : `#${rank}  You`, fmt(km), accent, 700, 30 * u, 1);
    ctx.globalAlpha = 1; ctx.fillStyle = accent; // a tick marking your row
    ctx.fillRect(x1 + 12 * u, cy - 13 * u, 4 * u, 26 * u);

    if (fr.out > 0) { // the parting shot: how far the next one up still is
      const e = clamp((fr.out - 1.0) / 0.4), rise = 1 - (1 - e) ** 3;
      const next = rivals[below + 1];
      const gap = next ? next.km - km : 0;
      const short = gap < 100 ? Math.round(gap * 10) / 10 : nf.format(Math.round(gap));
      const zh = lang === 'zh';
      // The flattering ending names only what the traveller is ahead of: the one they last passed, never the one still ahead.
      const passed = flatter && next && below >= 0 && km - rivals[below].km >= 1 ? rivals[below] : null;
      const lead = passed ? km - passed.km : 0, ahead = lead < 100 ? Math.round(lead * 10) / 10 : nf.format(Math.round(lead));
      const head = !next ? (zh ? '排行榜上已經沒有對手了' : 'No one left to beat')
        : passed ? (zh ? `比${passed.name.zh}還遠 ${ahead} 公里` : `${ahead} km further than ${passed.name.en}`)
        : flatter ? '' // nothing passed by a clear margin yet: no line rather than a gap to someone ahead
        : zh ? `離${next.name.zh}還差 ${short} 公里` : `${short} km behind ${next.name.en}`;
      const tail = passed ? passed.quip[lang] : flatter && next ? '' : next ? next.quip[lang] : zh ? '連北極燕鷗的一生都輸給你' : "Even an Arctic tern's lifetime falls short";
      const square = shape === 'square'; // no room above the stamps there, so it sits under the year
      const room = wide ? 470 * u : square ? 430 * u : W - 2 * m;
      // among everyone who made one here, not among history's travellers
      const among = world ? rankAmong(s.km) : null;
      const rankLine = !among ? '' : zh ? `Travel Year ${nf.format(among.of)} 位旅人中的第 ${nf.format(among.rank)} 名` : `#${nf.format(among.rank)} of ${nf.format(among.of)} Travel Year travellers`;
      // ...and a rank only when it is one to show off (the top tenth). Otherwise how many travellers are behind them,
      // and when that is few, the farthest place they reached.
      const behindThem = among ? among.of - among.rank : 0, farAt = s.far && s.far.stop;
      const farName = farAt && (zh && farAt.zh ? farAt.zh : farAt.name);
      const place = !among || !flatter || among.rank * 10 <= among.of ? rankLine
        : behindThem >= 100 ? (zh ? `超過 Travel Year 上 ${nf.format(behindThem)} 位旅人` : `Ahead of ${nf.format(behindThem)} Travel Year travellers`)
        : farAt && s.far.km >= 1 ? (zh ? `最遠到${farName}，離出發地 ${nf.format(Math.round(s.far.km))} 公里` : `As far as ${farName}: ${nf.format(Math.round(s.far.km))} km from the start`)
        : '';
      const tight = square || wide; // no room for a third line there, so the quip gives way
      const up = place && !tight ? 52 * u : 0;
      const y = (square ? m + 192 * u : bottom - (wide ? 476 : 300) * u) + (1 - rise) * 18 * u - (markStyle === 'b' && !square ? 44 * u : 0) - up;
      const line = (text, yy, color, weight, size) => {
        font(ctx, weight, size);
        const tw = ctx.measureText(text).width;
        if (tw > room) font(ctx, weight, (size * room) / tw);
        ctx.strokeStyle = T.halo; ctx.lineWidth = 6 * u; ctx.lineJoin = 'round';
        ctx.strokeText(text, m, yy); ctx.fillStyle = color; ctx.fillText(text, m, yy);
      };
      ctx.globalAlpha = e; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (place) {
        line(place, y, accent, 700, (tight ? 34 : 44) * u);
        line(head, y + (tight ? 40 : 50) * u, T.ink, 650, (tight ? 28 : 32) * u);
        if (!tight) line(tail, y + 88 * u, T.ink, 500, 24 * u);
      } else {
        line(head, y, T.ink, 650, (square ? 34 : 40) * u);
        line(tail, y + (square ? 36 : 42) * u, T.ink, 500, 26 * u);
      }
      if (markStyle === 'b' && mark) line(`${zh ? '換你了 → ' : 'Your turn → '}${mark}`, y + (square ? 74 : 86) * u, T.inks[0], 650, 27 * u);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }
  if (fr.out > 0 && s.legs) { // year totals, stamped like a passport page
    const laps = s.km / EARTH_ROUND_KM;
    const one = (n, a, b) => (n === 1 ? a : b);
    const stamps = [
      ['circle', s.countries, one(s.countries, 'COUNTRY', 'COUNTRIES'), String(year), -9],
      ['oval', s.cities, one(s.cities, 'CITY', 'CITIES'), String(year), 6],
      ['ticket', s.legs, s.allAir ? one(s.legs, 'FLIGHT', 'FLIGHTS') : one(s.legs, 'JOURNEY', 'JOURNEYS'), String(year), -4],
      // distance as laps of the equator: "0.5×" reads faster than a five-digit number
      // ...but less than one lap reads as small, so the flattering ending stamps the distance itself
      flatter && laps < 1 ? ['box', nf.format(Math.round(s.km)), 'KILOMETRES', String(year), 5]
        : ['box', `${laps.toFixed(laps < 0.1 ? 2 : 1)}×`, 'AROUND THE EARTH', `${nf.format(Math.round(s.km))} KM`, 5],
    ];
    const size = shape === 'square' ? 0.86 : 1;
    const colW = (W - 2 * m) / 4;
    stamps.forEach(([kind, value, word, small, tilt], i) => {
      const e = clamp((fr.out - (1.0 + i * 0.25)) / 0.22);
      if (e <= 0) return;
      const land = 1 - (1 - e) ** 3; // comes down fast, stops dead
      const sprite = stampSprite(kind, String(value), word, small, T.inks[i], u * size);
      const x = shape === 'wide' ? m + (118 + (i % 2) * 236) * u : m + colW * (i + 0.5);
      const y = shape === 'wide' ? bottom - (100 + (1 - Math.floor(i / 2)) * 200) * u : bottom - (104 + [0, 16, -6, 12][i]) * u * size;
      ctx.save();
      ctx.translate(x, y); ctx.rotate((tilt * Math.PI) / 180); ctx.scale(lerp(1.6, 1, land), lerp(1.6, 1, land));
      ctx.globalAlpha = Math.min(1, e * 1.8);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
    });
  }
  if (mark) { // where the picture was made, so people who see it can make their own
    const ending = fr.out > 0 && s.legs && markStyle;
    if (ending && markStyle === 'a') { // same corner, but dark and larger once the trip is over
      ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = T.ink; font(ctx, 650, 30 * u);
      ctx.fillText(mark, W - 76 * u, H - 26 * u);
    } else if (ending && markStyle === 'c') { // an outlined tag in stamp ink, centred under the stamps
      const text = `${lang === 'zh' ? '做你的' : 'MAKE YOURS'}  ·  ${mark}`;
      font(ctx, 650, 24 * u);
      const tw = ctx.measureText(text).width, bw = tw + 44 * u, bh = 42 * u, cx = W / 2, cy = H - 36 * u;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.012);
      ctx.strokeStyle = T.inks[1]; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8 * u); ctx.stroke();
      ctx.fillStyle = T.inks[1]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1 * u); ctx.restore();
    } else if (!(ending && markStyle === 'b')) {
    ctx.globalAlpha = 0.75; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = T.sub; font(ctx, 500, 22 * u);
    ctx.fillText(mark, W - 76 * u, H - 28 * u);
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }
  ctx.restore();
}
