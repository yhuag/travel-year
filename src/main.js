import './made.js'; // first: a short link's code becomes its trip before anything reads the address
import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import Sortable from 'sortablejs';
import { ROUTES } from './render.js';
import { readPlaces } from './photos.js';
import { searchCities, parseItinerary, splitItinerary, countryZh, countryEn, quickPicks, nearestCity, cityAt, loadMore, setWideSearch } from './cities.js';
import { buildTimeline, frameAt, draw, globeAt } from './render.js';
import { vec, lonLat, angle, clamp, EARTH_KM } from './geo.js';
import { download, makeImage, recordVideo } from './export.js';
import { makeScore } from './sound.js';
import { BASE, lang, setLang, t, listJoin, cityName, translatePage } from './i18n.js';
import { WANTS } from './wants.js';
import { STORE_SETUP, supporterOffered, isSupporter, signature, setSignature, unlock, supporterKey } from './supporter.js';
import { cameByLink, source, clubOn, club, onClub, hello, made, mayRecord, newGift, inviteParam, videoOpen, step, sendNote } from './club.js';

import { captionLine, guestLines } from './caption.js';
import { rankAmong } from './data/spread.js';
import { rememberRival, rival, chaseLines, sendBackLines, sendBackText } from './rival.js';
const MARK_TRY = /^localhost$/.test(location.hostname) ? new URLSearchParams(location.search).get('mark') || '' : ''; // local preview only
const FORMATS = { tall: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };
const STORE = 'travel-year:v1';
// In January and February people are still making last year's picture, so that is the year it starts with.
const THIS_YEAR = String(new Date().getFullYear() - (new Date().getMonth() < 2 ? 1 : 0));
// City names on the picture in the reader's language: previewed on this computer only until it is approved.
const ON_THIS_COMPUTER = ['localhost', '127.0.0.1'].includes(location.hostname);
// The simpler first screen won its experiment (34% of newcomers added a city, against 24%): every newcomer gets it now.
const FIRST = true;
// Adding cities from photos did not help in its experiment, and half of the photos carried no place: it is off.
// On this computer ?photos=1 shows it.
const PHOTOS = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('photos') === '1';
// An experiment: for half of the browsers (group b) a newcomer's own city is already on the map, so their first tap
// draws a flight; the other half (a) get the first screen as it is. The group is drawn once and kept, and each group's
// newcomers are counted apart. On this computer ?seed (or ?seed=lon,lat) picks b and ?seed=0 picks a.
const SEED = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('seed');
// The one-large-button landing for a friend's visitors did no better in its experiment and is off; ?guest=1 still previews it on this computer.
const GUEST2 = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('guest') === '1';
// An experiment, for people who came by a friend's link: for half of the browsers (group b) their own trip is measured
// against the friend's, in the heading while they build it and on the card after a save, and only ever by what they
// have more of. The other half (a) see everything as before. Drawn once and kept, and counted apart. On this
// computer ?rival=1 picks b and ?rival=0 picks a.
const RV = (() => {
  const forced = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('rival');
  if (forced !== null && forced !== false) return forced === '0' ? 'a' : 'b';
  let arm = null;
  try { arm = localStorage.getItem('travel-year:rv'); } catch { /* private mode */ }
  if (arm !== 'a' && arm !== 'b') {
    arm = Math.random() < 0.5 ? 'a' : 'b';
    try { localStorage.setItem('travel-year:rv', arm); } catch { /* keeps this visit's draw only */ }
  }
  return arm;
})();
const byFriend = () => !state.guest && !state.sample && state.stops.length >= 2 ? rival() : null; // both groups: for the counts
const chasing = () => (RV === 'b' ? byFriend() : null);
// The wider search (Japanese and Korean names, sights, every airport code, places picked out of a sentence)
// won its experiment and is for everyone.
const SR = 'b';
setWideSearch(SR === 'b');
// The preview is drawn at the size the screen shows, not at the download size; pictures and videos keep every
// pixel. Adopted for everyone on 2027-01-01: more previews ran smoothly and nothing else changed.
const LITE = true;
// The last frame says where the trip ranks among everyone who made one here. Adopted for everyone on
// 2027-01-01: more people downloaded and shared. The counts keep the name they had as group b.
const WR = 'b';
const WORLD = true;
// An experiment on the ending: for half of the browsers (group b) the picture, the video's last frame and the share
// text name only what the traveller is ahead of: a rank only in the top tenth, otherwise how many travellers are
// behind them or the farthest place they reached, and the rival they last passed instead of the one still ahead.
// The other half (a) keep the plain rank. Drawn once and kept, counted apart. On this computer ?flatter=1 picks b, ?flatter=0 a.
const FL = (() => {
  const forced = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('flatter');
  if (forced !== null && forced !== false) return forced === '0' ? 'a' : 'b';
  let arm = null;
  try { arm = localStorage.getItem('travel-year:fl'); } catch { /* private mode */ }
  if (arm !== 'a' && arm !== 'b') {
    arm = Math.random() < 0.5 ? 'a' : 'b';
    try { localStorage.setItem('travel-year:fl', arm); } catch { /* keeps this visit's draw only */ }
  }
  return arm;
})();
const FLATTER = FL === 'b';
// An experiment on the closing view: for half of the browsers (group b) the finished picture looks at the point that
// keeps the farthest stop as near the middle as it can be, so a far trip is not squeezed onto the rim of the globe.
// The other half (a) keep the middle of all the stops. Drawn once and kept, counted apart. On this computer ?fair=1 picks b, ?fair=0 a.
const VW = (() => {
  const forced = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('fair');
  if (forced !== null && forced !== false) return forced === '0' ? 'a' : 'b';
  let arm = null;
  try { arm = localStorage.getItem('travel-year:vw'); } catch { /* private mode */ }
  if (arm !== 'a' && arm !== 'b') {
    arm = Math.random() < 0.5 ? 'a' : 'b';
    try { localStorage.setItem('travel-year:vw', arm); } catch { /* keeps this visit's draw only */ }
  }
  return arm;
})();
const FAIR = VW === 'b';
// A sound experiment: for half of the browsers (group b) a recorded video carries a soundtrack made in the
// browser (src/sound.js). Drawn once and kept, counted apart. On this computer ?sound=1 picks b and ?sound=0 picks a.
const SN = (() => {
  const forced = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('sound');
  if (forced !== null && forced !== false) return forced === '0' ? 'a' : 'b';
  let arm = null;
  try { arm = localStorage.getItem('travel-year:sn'); } catch { /* private mode */ }
  if (arm !== 'a' && arm !== 'b') {
    arm = Math.random() < 0.5 ? 'a' : 'b';
    try { localStorage.setItem('travel-year:sn', arm); } catch { /* keeps this visit's draw only */ }
  }
  return arm;
})();
// Switched off for visitors on 2027-01-01: the first recordings with sound ran less smoothly than those without.
// Only an address that carries ?sound=1 records with sound, for testing on a real phone; ?sound=0 marks the
// silent recording to compare it with. Both groups keep counting how smoothly a recording runs.
const SOUND_TEST = new URLSearchParams(location.search).get('sound');
const SOUND = SOUND_TEST === '1';
// Counted for both groups, and again by which half of all travellers the trip falls in (hi = the farther half).
function wr(what) {
  step(`wr_${WR}_${what}`);
  step(`sn_${SN}_${what}`);
  const { rank, of } = rankAmong(timeline.stats.km);
  step(`wr_${WR}_${rank * 2 <= of ? 'hi' : 'lo'}_${what}`);
  step(`fl_${FL}_${what}`); step(`fl_${FL}_${rank * 2 <= of ? 'hi' : 'lo'}_${what}`);
  step(`vw_${VW}_${what}`); step(`vw_${VW}_${rank * 2 <= of ? 'hi' : 'lo'}_${what}`); // the farther half is where the view differs most
}
// The seeded start made no difference in its experiment and is off; ?seed still previews it on this computer.
const SD = SEED !== null && SEED !== false && SEED !== '0' ? 'b' : 'a';
const LOCAL_NAMES = ['localhost', '127.0.0.1'].includes(location.hostname);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const nf = new Intl.NumberFormat('en-US');
translatePage();
$('aboutSite').href = `${BASE}${lang === 'zh' ? 'about/' : 'en/about/'}`;
$('lang').addEventListener('click', () => { if (!state.guest) localStorage.setItem(STORE, JSON.stringify(state)); sessionStorage.setItem('travel-year:still', '1'); setLang(lang === 'zh' ? 'en' : 'zh'); });
const placeNote = (s) => (lang === 'zh' ? [s.zh, countryZh(s.cc)].filter(Boolean).join('・') : countryEn(s.cc));

// ---------------------------------------------------------------- state
// A trip is just an ordered list of stops. `mode` describes how you arrived at that stop.

function sample() {
  const pick = (n) => ({ ...searchCities(n, 1)[0], mode: 'air' });
  const stops = (lang === 'zh' ? ['Taipei', 'Tokyo'] : ['New York', 'London']).map(pick); // one flight to show how it works; the rest is the visitor's
  return { name: '', year: THIS_YEAR, format: 'tall', theme: 'day', stops, sample: true };
}
// A trip can travel in a link: "#trip=25.048,121.532;35.690,139.692g&year=2026".
// Only coordinates and a few checked settings are read from it; cities are looked up locally.
const SITE = /^(localhost|127\.|\[::1\]|$)/.test(location.hostname) ? 'Travel Year' : (location.host + BASE).replace(/^www\./, '').replace(/\/(index\.html)?$/, '');
function shareLink() {
  // Kept short and free of %-escapes so it reads as a link, not as noise: "#go=25.05_121.53~35.69_139.69".
  // Anything left at its default stays out.
  const num = (n) => String(Number(n.toFixed(2)));
  const go = state.stops.map((s) => `${num(s.lat)}_${num(s.lon)}${s.mode === 'ground' ? 'g' : ''}`).join('~');
  const q = new URLSearchParams();
  if (state.name) q.set('name', state.name);
  q.set('year', state.year); // always written, so a link keeps its year after the calendar turns
  if (state.format !== 'tall') q.set('f', state.format);
  if (state.theme !== 'day') q.set('t', state.theme);
  if ((state.color || 'blue') !== 'blue') q.set('c', state.color);
  if (state.line === 'dash') q.set('l', 'dash');
  if (inviteParam()) q.set('r', inviteParam()); // whoever opens this came through me
  const rest = q.toString();
  // English links go to /en/, the English page with an English preview card.
  return `${location.origin}${BASE}${lang === 'en' ? 'en/' : ''}#go=${go}${rest ? `&${rest}` : ''}`;
}
// What goes out with a shared picture or video: the year in one line, and the link to tap.
const caption = () => `${captionLine(timeline.stats, state.year, lang, WORLD, FLATTER)}\n${shareLink()}`;
function fromLink() {
  // The trip rides in the #fragment; the "open in Chrome" hand-off has to use ?query instead.
  const inHash = new URLSearchParams(location.hash.slice(1));
  const viaHash = Boolean(inHash.get('go') || inHash.get('trip'));
  const q = viaHash ? inHash : new URLSearchParams(location.search);
  const packed = q.get('go') || q.get('trip'); // "trip" is the older, longer spelling; links already out there use it
  if (!packed) return null;
  history.replaceState(null, '', location.pathname); // later edits belong to the visitor
  const stops = packed.split(/[;~]/).slice(0, 200).map((part) => {
    const m = /^(-?\d+(?:\.\d+)?)[,_](-?\d+(?:\.\d+)?)(g?)$/.exec(part);
    const city = m && cityAt(Number(m[1]), Number(m[2]));
    return city && { ...city, mode: m[3] ? 'ground' : 'air' };
  }).filter(Boolean);
  if (!stops.length) return null;
  const year = q.get('year') || '';
  return {
    name: (q.get('name') || '').slice(0, 40),
    year: /^\d{1,4}$/.test(year) ? year : THIS_YEAR,
    format: FORMATS[q.get('f')] ? q.get('f') : 'tall',
    theme: q.get('t') === 'night' ? 'night' : 'day',
    color: ROUTES[q.get('c')] ? q.get('c') : 'blue',
    line: q.get('l') === 'dash' ? 'dash' : 'solid',
    stops,
    // A trip in the #fragment is someone's shared link: the visitor is looking at a friend's year,
    // and it must not replace their own until they say so. (The ?query form carries their own trip across browsers.)
    ...(viaHash ? { guest: true } : {}),
  };
}
function load() {
  const shared = fromLink();
  if (shared) return shared;
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && Array.isArray(s.stops) && FORMATS[s.format] && !s.seed) return s; // a guessed start is never kept
  } catch { /* fall through to the sample trip */ }
  return sample();
}

const state = load();
let timeline = buildTimeline(state.stops, { fair: FAIR });
let playing = false;   // preview or recording in progress
let recording = false;
let playStart = 0;
let dragFrom = null;
let manual = null;     // globe centre chosen by dragging, used for the still picture

const canvas = $('canvas');
const ctx = canvas.getContext('2d');

// The visitor's own trip, if this browser has one saved.
function ownTrip() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && Array.isArray(s.stops) && FORMATS[s.format] && !s.sample) return s;
  } catch { /* none */ }
  return null;
}
function commit({ keepView = false } = {}) {
  // Editing a friend's trip makes it the visitor's, unless they already have one of their own to lose.
  if (state.guest && !ownTrip()) leaveGuest();
  if (!state.guest && !state.seed) localStorage.setItem(STORE, JSON.stringify(state));
  timeline = buildTimeline(state.stops, { fair: FAIR });
  if (!keepView) manual = null;
  hideNext();
  renderGuest();
  renderList();
  renderPicker();
  renderControls();
  paint();
}

// ---------------------------------------------------------------- picture

// The still picture: the end of the animation, turned to wherever the globe was dragged.
function stillFrame() {
  const frame = frameAt(timeline, timeline.still);
  if (manual) frame.center = manual;
  else if (waiting()) frame.center = vec(home.lon + 18 * Math.sin(idleT * 0.3), home.lat); // the globe sways while it waits
  return frame;
}

// A newcomer whose city is already on the map: the globe sways slowly and the city pulses until they tap.
let idleT = 0, idling = false;
const waiting = () => Boolean(state.seed) && Boolean(home) && !playing;
function idle(now) {
  if (!waiting() || matchMedia('(prefers-reduced-motion: reduce)').matches) { idling = false; return; }
  idleT = now / 1000;
  paint();
  requestAnimationFrame(idle);
}
function startIdle() { if (!idling) { idling = true; requestAnimationFrame(idle); } }

let full = false; // true while a download needs the canvas at its full size
function paint(t = timeline.still) {
  const [fw, fh] = FORMATS[state.format];
  let w = fw, h = fh;
  if (LITE) {
    // the box the full-size canvas would take on screen; downloads and recordings keep every pixel
    const stage = canvas.parentElement;
    const pad = parseFloat((getComputedStyle(canvas).maxWidth.match(/([\d.]+)px/) || [0, 56])[1]);
    const fit = Math.min(1, (stage.clientWidth - pad) / fw, (stage.clientHeight - pad) / fh);
    canvas.style.width = `${fw * fit}px`; canvas.style.height = `${fh * fit}px`;
    const k = full || recording ? 1 : Math.min(1, Math.ceil(fit * Math.min(devicePixelRatio || 1, 3) * 8) / 8);
    w = Math.round(fw * k); h = Math.round(fh * k);
  }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const frame = playing ? frameAt(timeline, t) : stillFrame();
  draw(ctx, w, h, timeline, frame, { ...state, year: /^\d{1,3}$/.test(state.year) ? '' : state.year, localNames: LOCAL_NAMES, world: WORLD, flatter: FLATTER, lang, pulse: waiting() ? (idleT * 0.6) % 1 : null, mark: isSupporter() ? signature() : SITE, markStyle: isSupporter() ? '' : MARK_TRY, moving: Boolean(dragFrom?.moved) });
}

function tick(now) {
  if (!playing) return;
  // A recording opens on the finished poster for a moment: apps use a video's first frame as its
  // cover, and the first frame of the flight itself is an almost empty globe.
  const lead = recording ? COVER : 0;
  const t = (now - playStart) / 1000 - lead;
  if (t < 0) { paint(); return requestAnimationFrame(tick); }
  paint(Math.min(t, timeline.total));
  if (t >= timeline.total) {
    const own = !state.sample && !recording && !glimpse;
    // Saw their own trip through to the end. One city alone is not a trip yet, so it is not counted.
    if (own && state.stops.length > 1) { step('watched'); step(`${source}_watched`); wr('watched'); step(`watched_stops_${stopsGroup()}`); }
    else if (state.sample && !glimpse) step('fresh_watched'); // a newcomer let the sample play to the end
    const full = document.body.classList.contains('watching');
    stop();
    if (own) offerNext(full);
    return;
  }
  requestAnimationFrame(tick);
}
const COVER = 0.5; // seconds of finished poster at the start of a recorded video
function play(from = 0) {
  hideNext();
  const running = playing;
  playing = true;
  glimpse = from > 0;
  playStart = performance.now() - from * 1000;
  renderControls();
  if (!running) requestAnimationFrame(tick);
}
let glimpse = false; // playing only the newest flight, right after its city was added: not a watch of the whole trip
// The animation just ended: the picture stays as large as it was watched, with what to do next on it.
function offerNext(full) {
  if (!timeline.legs.length || state.guest) return;
  if (full) document.body.classList.add('watching');
  $('after').hidden = false;
  step('after_shown');
}
function hideNext() {
  if ($('after').hidden) return;
  $('after').hidden = true;
  document.body.classList.remove('watching');
}
$('afterEdit').addEventListener('click', hideNext);
$('afterVideo').addEventListener('click', () => { step('after_video'); hideNext(); $('video').click(); });
$('afterImage').addEventListener('click', () => { step('after_image'); hideNext(); $('png').click(); });
let onStop = null;
function stop() {
  playing = false;
  glimpse = false;
  document.body.classList.remove('watching');
  const done = onStop; onStop = null;
  if (done) done();
  renderControls();
  paint();
}

// ---------------------------------------------------------------- itinerary list

const list = $('stops');
function renderList() {
  const pts = state.stops.map((s) => vec(s.lon, s.lat));
  list.innerHTML = state.stops.map((s, i) => {
    const km = i ? Math.round(angle(pts[i - 1], pts[i]) * EARTH_KM) : 0;
    const leg = i
      ? `<button type="button" class="leg" data-mode="${s.mode}" title="${t('legTitle')}">${t(s.mode === 'ground' ? 'ground' : 'air')} ${nf.format(km)} km</button>`
      : `<span class="start">${t('start')}</span>`;
    return `<li class="stop">
      <span class="grip" title="${t('gripTitle')}"></span>
      <span class="city">${esc(lang === 'zh' && s.zh ? s.zh : s.name)}<small>${esc(lang === 'zh' ? [s.zh && s.name, countryZh(s.cc)].filter(Boolean).join('・') : placeNote(s))}</small></span>
      ${leg}
      <button type="button" class="remove" aria-label="${esc(t('remove', { name: s.name }))}">×</button>
    </li>`;
  }).join('');
  $('empty').hidden = state.stops.length > 0;
  // A first-time visitor is looking at a sample: say where to start, until they do.
  const fresh = Boolean(state.sample);
  $('guide').hidden = !fresh;
  $('search').classList.toggle('nudge', fresh);
  list.classList.toggle('sample', fresh);
}

list.addEventListener('click', (e) => {
  const row = e.target.closest('.stop');
  if (!row) return;
  const i = [...list.children].indexOf(row);
  delete state.sample; // editing the sample makes it theirs
  if (e.target.closest('.remove')) state.stops.splice(i, 1);
  else if (e.target.closest('.leg')) state.stops[i].mode = state.stops[i].mode === 'ground' ? 'air' : 'ground';
  else return;
  commit();
});

Sortable.create(list, {
  animation: 160,
  filter: 'button', // the whole row drags, except its buttons
  preventOnFilter: false,
  delay: 150, delayOnTouchOnly: true, // on a phone, a quick swipe still scrolls the list
  ghostClass: 'dragging',
  onEnd({ oldIndex, newIndex }) {
    if (oldIndex === newIndex) return;
    delete state.sample;
    state.stops.splice(newIndex, 0, state.stops.splice(oldIndex, 1)[0]);
    commit();
  },
});

// Adds stops to the end. The sample trip makes way for the visitor's first own city;
// returns true when that happened.
function addStop(...cities) {
  const first = Boolean(state.sample);
  if (first) { if (!state.seed) state.stops = []; delete state.sample; delete state.seed; }
  state.stops.push(...cities.map((city) => ({ ...city, mode: 'air' })));
  commit({ keepView: !first });
  list.scrollTop = list.scrollHeight;
  step('city1'); if (first) { step('fresh_city1'); step(`${source}_city1`); if (IN_APP) step('fresh_app_city1'); } // someone who had not started yet
  if (state.stops.length >= 3) { step('city3'); step(`${source}_city3`); }
  if (byFriend()) step(`rv_${RV}_route`); // a friend's visitor now has a route of their own
  return first;
}
// One tap added a city: say so, with a way back in case the tap was a slip.
function addOne(city) {
  const seeded = Boolean(state.seed);
  const first = addStop(city) && !seeded;
  const stop = state.stops.at(-1);
  // Show the flight this city just added, then settle on the finished picture.
  const leg = timeline.legs.at(-1);
  if (leg && leg.to === state.stops.length - 1 && !recording && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(leg.t0);
  say(t(first ? 'addedFirst' : 'added', { name: cityName(city) }), 7000, {
    label: t('undo'),
    run() {
      const i = state.stops.lastIndexOf(stop);
      if (i >= 0) { state.stops.splice(i, 1); commit({ keepView: true }); }
      say('');
    },
  });
}

// Photos carry where they were taken: read that on this device and turn it into the trip, oldest first.
async function addFromPhotos(files) {
  if (!files.length) return;
  say(t('photoReading', { n: files.length }), 60000);
  const { places, total, located } = await readPlaces(files);
  const thisYear = places.filter((p) => p.time.startsWith(String(state.year)));
  const cities = [];
  for (const p of thisYear.length ? thisYear : places) {
    const city = nearestCity(p.lon, p.lat, 1.2);
    if (city && cities.at(-1) !== city) cities.push(city);
  }
  if (!located) { step('photo_none'); return say(t('photoNoPlace', { total }), 12000); }
  if (!cities.length) { step('photo_nocity'); return say(t('photoNoCity', { located }), 9000); }
  step('photo_ok');
  const before = state.stops, wasSample = state.sample;
  addStop(...cities);
  say(t('photoAdded', { n: cities.length, located }), 9000, {
    label: t('undo'),
    run() { state.stops = before; if (wasSample) state.sample = wasSample; else delete state.sample; commit(); say(''); },
  });
}
$('photoRow').hidden = !PHOTOS;
for (const [button, input] of [['photoPick', 'photoIn'], ['photoFiles', 'photoFilesIn']]) {
  $(button).addEventListener('click', () => { step(button === 'photoPick' ? 'photo_tap' : 'photo_files'); $(input).click(); });
  $(input).addEventListener('change', (e) => { const files = [...e.target.files]; e.target.value = ''; addFromPhotos(files); });
}

$('home').addEventListener('click', () => { delete state.sample; if (state.stops.length) addStop(state.stops[0]); });
// Clearing throws away everything the visitor built, so it comes with a way back.
$('clear').addEventListener('click', () => {
  const kept = state.stops, wasSample = state.sample;
  delete state.sample; state.stops = []; commit();
  if (kept.length < 2 || wasSample) return;
  say(t('cleared'), 8000, {
    label: t('undo'),
    run() { if (!state.stops.length) { state.stops = kept; commit(); } say(''); },
  });
});
// Escape puts away whichever window is open.
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const id of ['paySheet', 'clubSheet', 'opinion', 'spread']) { const el = $(id); if (el && !el.hidden) { el.hidden = true; return; } }
});

// ---------------------------------------------------------------- one-tap cities

const picker = $('picker');
let region = lang === 'zh' ? quickPicks[0].region : '美洲'; // English visitors mostly start from the Americas
let home = null, homeRegion = null, tabChosen = false; // the city nearest the visitor leads its region's buttons
function setHome([lon, lat]) {
  if (home || !(state.sample || (GUEST2 && state.guest))) return; // only for someone who has not started yet
  home = nearestCity(lon, lat, 3);
  if (!home) return;
  const reach = (g) => Math.min(...g.cities.map((c) => Math.hypot(c.lat - home.lat, ((c.lon - home.lon + 540) % 360) - 180)));
  homeRegion = quickPicks.reduce((a, b) => (reach(b) < reach(a) ? b : a)).region;
  if (!tabChosen) region = homeRegion;
  step('near_shown');
  if (SD === 'b' && !state.guest) { if (playing) stop(); step('sd_shown'); state.stops = [{ ...home, mode: 'air' }]; state.seed = true; commit(); startIdle(); }
  renderPicker();
  renderGuest();
}
function renderPicker() {
  const mine = []; // cities already in the trip, for quick returns home
  for (const s of state.stops) if (!mine.some((c) => c.name === s.name && c.cc === s.cc)) mine.push(s);
  const groups = [...(mine.length && !state.sample ? [{ region: 'mine', cities: mine.slice(0, 12) }] : []), ...quickPicks];
  const open = groups.find((g) => g.region === region) || groups[0];
  const same = (c) => home && c.name === home.name && c.cc === home.cc;
  const cities = state.seed ? open.cities.filter((c) => !same(c)) : home && open.region === homeRegion ? [home, ...open.cities.filter((c) => c !== home)] : open.cities;
  picker.classList.toggle('first', !!state.sample);
  picker.innerHTML = `<div class="tabs" role="tablist">${groups.map((g) =>
    `<button type="button" role="tab" data-region="${g.region}" aria-selected="${g === open}">${g.region === 'mine' ? t('mine') : t(`region.${g.region}`)}</button>`).join('')}</div>
    <div class="chips">${cities.map((c, i) =>
    `<button type="button" data-city="${i}" title="${esc(c.name)}">${esc(cityName(c))}</button>`).join('')}</div>`;
  picker.onclick = (e) => {
    const tab = e.target.closest('[data-region]'), chip = e.target.closest('[data-city]');
    if (tab) { region = tab.dataset.region; tabChosen = true; renderPicker(); }
    else if (chip) {
      const c = cities[+chip.dataset.city];
      if (c === home && state.sample) step('near_pick');
      addOne(c);
    }
  };
}

// ---------------------------------------------------------------- city search

const search = $('search');
const results = $('results');
let found = [];
let active = 0;
let bulk = null; // { cities, missing } when the box holds a whole itinerary

function renderResults() {
  const open = search.value.trim() !== '';
  results.hidden = !open;
  search.setAttribute('aria-expanded', String(open));
  if (!open) return;
  if (bulk) {
    const route = bulk.cities.map((c) => esc(cityName(c))).join(' → ');
    const missing = bulk.missing.length ? `<li class="none">${esc(t('bulkMissing', { list: listJoin(bulk.missing) }))}</li>` : '';
    results.innerHTML = bulk.cities.length
      ? `<li role="option" class="bulk" data-bulk aria-selected="true"><span><b>${t('bulkAdd', { n: bulk.cities.length })}</b><small>${route}</small></span></li>${missing}`
      : `<li class="none">${t('bulkNone')}</li>`;
    return;
  }
  results.innerHTML = found.length
    ? found.map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === active}">
        <span>${esc(c.name)}${lang === 'zh' && c.zh ? ` <small>${esc(c.zh)}</small>` : ''}</span><small>${esc(lang === 'zh' ? countryZh(c.cc) : countryEn(c.cc))}</small></li>`).join('')
    : `<li class="none">${t(SR === 'b' && missKind(search.value) === 'flight' ? 'flightHint' : 'notFound')}</li>`;
}
function choose(i) {
  if (bulk) {
    if (!bulk.cities.length) return;
    const { cities, missing } = bulk;
    addStop(...cities);
    say(missing.length ? t('addedSkipped', { n: cities.length, list: listJoin(missing) }) : t('addedMany', { n: cities.length }));
  } else if (found[i]) { if (addStop(found[i])) say(t('addedFirst', { name: cityName(found[i]) })); }
  else return;
  search.value = '';
  bulk = null;
  found = [];
  renderResults();
  search.focus();
}
let missTimer = 0;
// What kind of thing a search that found nothing was, by its shape alone: the words themselves are never sent.
function missKind(text) {
  const q = text.trim();
  if (/^[a-z]{2}\s?\d{1,4}[a-z]?$/i.test(q)) return 'flight'; // a flight number
  if (/^[a-z]{3,4}$/i.test(q) && q === q.toUpperCase()) return 'code'; // an airport code we do not know
  if (/\d/.test(q)) return 'num';
  if (q.length >= 20 || q.split(/\s+/).length >= 4) return 'long'; // a sentence or a pasted line
  if (/[\u3040-\u30ff]/.test(q)) return 'kana';
  if (/[\uac00-\ud7af]/.test(q)) return 'ko';
  if (/[\u3400-\u9fff]/.test(q)) return q.length <= 2 ? 'zh2' : 'zh';
  if (/^[\p{Script=Latin}\s.'’-]+$/u.test(q)) return q.length <= 4 ? 'latin4' : 'latin';
  return 'other';
}
let typed = false;
function lookUp() {
  if (!typed && search.value.trim().length >= 2) { typed = true; }
  bulk = splitItinerary(search.value).length > 1 ? parseItinerary(search.value) : null;
  found = bulk ? [] : searchCities(search.value);
  if (SR === 'b' && !bulk && search.value.trim().length >= (/[^\u0000-\u024f]/.test(search.value) ? 4 : 5)) { // a sentence, or names with spaces between: take the places it names
    const named = parseItinerary(search.value);
    if (named.cities.length >= 2 || (!found.length && named.cities.length)) { bulk = named; found = []; }
  }
  clearTimeout(missTimer); // count a miss only once typing has settled: input methods pass through unmatched text
  if (!bulk && !found.length && search.value.trim().length >= 2) missTimer = setTimeout(() => { step('search_miss'); step(`miss_${missKind(search.value)}`); }, 2500);
  active = 0;
  renderResults();
}
search.addEventListener('input', lookUp);
search.addEventListener('paste', (e) => { // a single-line box would drop line breaks, so keep them as separators
  const text = e.clipboardData?.getData('text') || '';
  if (!/[\n\r\t]/.test(text)) return;
  e.preventDefault();
  search.setRangeText(text.trim().split(/[\n\r\t]+/).join('、'), search.selectionStart, search.selectionEnd, 'end');
  lookUp();
});
search.addEventListener('keydown', (e) => {
  if (e.isComposing) return; // let the Chinese IME finish first
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (found.length) active = (active + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length;
    renderResults();
  } else if (e.key === 'Enter') choose(active);
  else if (e.key === 'Escape') { search.value = ''; bulk = null; found = []; renderResults(); }
});
results.addEventListener('mousedown', (e) => {
  e.preventDefault(); // keep focus in the search box
  const li = e.target.closest('li[data-i], li[data-bulk]');
  if (li) choose(+li.dataset.i || 0);
});
search.addEventListener('blur', () => { results.hidden = true; });
search.addEventListener('focus', renderResults);
if (SR === 'b') { // the larger search data arrives the first time the box is used
  const fetchMore = () => loadMore().then(() => { if (search.value.trim()) lookUp(); });
  search.addEventListener('focus', fetchMore, { once: true });
  search.addEventListener('input', fetchMore, { once: true });
}

// ---------------------------------------------------------------- name, year, format, theme

$('name').value = state.name;
$('year').value = state.year;

// ---- a friend's link: say whose year this is, and offer the visitor their own
function renderGuest() {
  const on = Boolean(state.guest);
  if (on) rememberRival(state.name.trim(), timeline.stats);
  const chase = chasing();
  $('guest').hidden = !on;
  const big = on && GUEST2;
  document.body.classList.toggle('visiting', big);
  $('guest').classList.toggle('big', big);
  $('guestOwn').textContent = big && home && !ownTrip() ? t('guestGo', { name: cityName(home) }) : t('guestOwn');
  const seeded = Boolean(state.seed) && Boolean(home) && !on;
  const starting = (FIRST || seeded) && Boolean(state.sample) && !on;
  const [head, sub] = on ? guestLines(timeline.stats, state.year, lang, state.name.trim(), WORLD) : seeded ? [t('seedAsk', { name: cityName(home) }), t('seedSub')] : starting ? [t('firstAsk'), t('firstSub')] : chase ? chaseLines(chase, timeline.stats, lang) : [t('heading'), t('intro')];
  document.body.classList.toggle('starting', starting);
  const from = starting && !seeded && (home || state.stops[0]);
  $('seedNot').hidden = !seeded;
  if (seeded) $('seedNot').textContent = t('seedNot', { name: cityName(home) });
  $('firstGo').hidden = !from;
  if (from) $('firstGo').textContent = t('firstGo', { name: cityName(from) });
  $('guide').textContent = t(seeded ? 'seedPick' : starting ? 'firstOther' : 'guide');
  document.querySelector('.brand h1').textContent = head;
  document.querySelector('.brand h1 + p').textContent = sub;
}
function leaveGuest() {
  delete state.guest;
  state.name = ''; // the name on the picture was the friend's
  $('name').value = '';
  renderGuest();
}
// The guess was wrong: back to the sample and an open choice.
$('seedNot').addEventListener('click', () => { step('seed_not'); Object.assign(state, { stops: sample().stops, sample: true }); delete state.seed; commit(); renderPicker(); renderGuest(); });
$('firstGo').addEventListener('click', () => {
  const from = home || state.stops[0];
  step('first_go'); if (from === home) step('near_pick');
  addOne(from);
});
$('guestKeep').addEventListener('click', () => { step('guest_keep'); step(`rv_${RV}_keep`); leaveGuest(); commit(); });
$('guestOwn').addEventListener('click', () => {
  step('guest_own'); step(`rv_${RV}_own`);
  if (playing) stop();
  const next = ownTrip() || sample();
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, next);
  $('name').value = state.name; $('year').value = state.year;
  renderGuest();
  commit();
  document.querySelector('.panel').scrollTo({ top: 0 });
  if (GUEST2 && home && state.sample) { step('guest_go'); addOne(home); } // their own city is the first stop
});
const cameAsGuest = Boolean(state.guest);
if (cameAsGuest) { step('guest_shown'); step(`rv_${RV}`); }
$('name').addEventListener('input', (e) => { state.name = e.target.value; commit({ keepView: true }); });
$('year').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, ''); state.year = e.target.value; commit({ keepView: true }); });

document.querySelectorAll('[data-format]').forEach((b) => b.addEventListener('click', () => { state.format = b.dataset.format; commit({ keepView: true }); }));
$('swatches').innerHTML = Object.keys(ROUTES).map((k) =>
  `<button type="button" data-color="${k}" aria-label="${t('colorNamed', { name: t(`color.${k}`) })}" title="${t(`color.${k}`)}"></button>`).join('');
document.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => { state.color = b.dataset.color; commit({ keepView: true }); }));
document.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => { state.theme = b.dataset.theme; commit({ keepView: true }); }));
document.querySelectorAll('[data-line]').forEach((b) => b.addEventListener('click', () => { state.line = b.dataset.line; commit({ keepView: true }); }));

function renderControls() {
  document.querySelectorAll('[data-format]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.format === state.format)));
  document.querySelectorAll('.choice [data-theme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === state.theme)));
  document.querySelectorAll('[data-line]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.line === (state.line === 'dash' ? 'dash' : 'solid'))));
  document.querySelectorAll('[data-color]').forEach((b) => {
    b.style.background = ROUTES[b.dataset.color][state.theme === 'night' ? 'night' : 'day'];
    b.setAttribute('aria-pressed', String(b.dataset.color === (state.color || 'blue')));
  });
  $('stage').dataset.theme = state.theme;
  const hasRoute = timeline.legs.length > 0;
  for (const id of ['play', 'stagePlay']) { // the same control in the panel and on the picture
    $(id).textContent = playing && !recording ? t('stop') : t('play');
    $(id).dataset.icon = playing && !recording ? 'stop' : 'play';
    $(id).disabled = !hasRoute || recording;
  }
  $('stagePlay').hidden = !hasRoute || recording;
  const left = recording || videoOpen() ? '' : passLabel();
  const note = document.createElement('span');
  note.className = 'badge';
  note.textContent = left;
  $('video').replaceChildren(recording ? t('cancelVideo') : t('video'), ...(left ? [note] : []));
  // Both stay available while the animation plays (it plays by itself on every visit);
  // a picture needs a route to be worth downloading, and the canvas is busy while a video records.
  $('video').disabled = !hasRoute;
  $('png').disabled = !hasRoute || recording;
  $('home').disabled = state.stops.length < 2;
  $('clear').disabled = !state.stops.length;
}

// ---------------------------------------------------------------- play and export

const fileName = (ext) => `travel-year-${state.year || 'trip'}.${ext}`;
// A short message that floats over the page and leaves by itself.
let toastTimer = 0;
const say = (text, ms = 6000, action = null) => {
  const el = $('status');
  el.textContent = text;
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action.label;
    button.addEventListener('click', action.run);
    el.append(button);
  }
  el.classList.toggle('show', Boolean(text));
  clearTimeout(toastTimer);
  if (text) toastTimer = setTimeout(() => el.classList.remove('show'), ms);
};

// On a phone the picture takes the whole screen while you watch a preview you asked for.
const watch = () => { if (playing) return stop(); document.body.classList.add('watching'); play(); };
$('play').addEventListener('click', () => { step('play'); watch(); });
$('stagePlay').addEventListener('click', () => { step('play'); watch(); });
$('share').addEventListener('click', async () => {
  step('share'); wr('share');
  copy(shareLink(), t('copied'));
});
// ---- handing over the file
// A computer just downloads. A phone gets a sheet with the finished file and a save button,
// because a phone browser only saves or shares in answer to a tap (the video is ready long
// after the tap that started it), and the browsers built into Messenger, LINE, Instagram
// and the like drop downloads without saying so.
const UA = navigator.userAgent;
const IN_APP = /FBAN|FBAV|FB_IAB|FB4A|Instagram|Line\/|MicroMessenger|KAKAOTALK|Threads|; wv\)/i.test(UA);
const ANDROID = /Android/i.test(UA);
const PHONE = IN_APP || matchMedia('(pointer: coarse)').matches;

// Opens this page, with the current trip, in Chrome on Android.
function chromeLink() {
  const here = new URL(shareLink());
  const path = `${here.host}${here.pathname}?${here.hash.slice(1)}`;
  return `intent://${path}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`https://${path}`)};end`;
}
for (const a of document.querySelectorAll('[data-open-chrome]')) {
  a.hidden = !ANDROID;
  a.addEventListener('click', () => { a.href = chromeLink(); });
}
for (const el of document.querySelectorAll('[data-in-app]')) el.hidden = !IN_APP;

const sheet = $('saveSheet');
let held = null; // { blob, name, url }
function closeSheet() {
  sheet.hidden = true;
  if (spreadDue) offerLink();
  $('savePreview').replaceChildren();
  if (held) URL.revokeObjectURL(held.url);
  held = null;
}
function hand(blob, name, done) {
  if (!PHONE) { download(blob, name); return say(done); }
  closeSheet();
  held = { blob, name, url: URL.createObjectURL(blob) };
  const video = blob.type.startsWith('video/');
  const view = document.createElement(video ? 'video' : 'img');
  view.src = held.url;
  if (video) Object.assign(view, { controls: true, playsInline: true, muted: true, loop: true });
  else view.alt = t('posterAlt');
  $('savePreview').replaceChildren(view);
  $('saveTitle').textContent = t(video ? 'videoReady' : 'imageReady');
  const file = new File([blob], name, { type: blob.type });
  const canShare = Boolean(navigator.canShare && navigator.canShare({ files: [file] }));
  $('saveShare').hidden = !canShare;
  // The tip only names buttons that are there: no word about Share where this browser cannot share a file.
  $('saveTip').textContent = (video ? '' : `${t('holdToSave')} `) + (canShare && timeline.legs.length ? t('shareCarries') : '');
  Object.assign($('saveFile'), { href: held.url, download: name });
  document.querySelector('.toast')?.classList.remove('show'); // an older note must not sit on the window either
  sheet.hidden = false; // the window says it is ready; a note on top of it would only cover its buttons
}
$('saveShare').addEventListener('click', async () => {
  if (!held) return;
  try {
    const files = [new File([held.blob], held.name, { type: held.blob.type })];
    const text = timeline.legs.length ? caption() : '';
    const withText = text && navigator.canShare({ files, text });
    if (text) navigator.clipboard?.writeText(text).catch(() => {}); // some apps keep the file and drop the words
    if (withText) { step('share_text'); wr('share'); }
    await navigator.share(withText ? { files, text } : { files });
  } catch (err) {
    if (err.name !== 'AbortError') $('saveTip').textContent = t('shareBlocked');
  }
});
$('saveClose').addEventListener('click', closeSheet);

// ---- a few seconds of fireworks, for the moment someone becomes a supporter
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const sky = document.createElement('canvas');
  sky.className = 'fireworks';
  const scale = Math.min(devicePixelRatio || 1, 2);
  sky.width = innerWidth * scale; sky.height = innerHeight * scale;
  document.body.append(sky);
  const g = sky.getContext('2d');
  g.scale(scale, scale);
  const colours = Object.values(ROUTES).map((c) => c.day);
  const sparks = [];
  const burst = (x, y) => {
    const colour = colours[Math.floor(Math.random() * colours.length)];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2, v = 2.2 + Math.random() * 3.2;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, colour });
    }
  };
  const shots = [[0.5, 0.34, 0], [0.28, 0.44, 320], [0.72, 0.4, 620], [0.42, 0.26, 950], [0.62, 0.3, 1250]];
  for (const [x, y, wait] of shots) setTimeout(() => burst(innerWidth * x, innerHeight * y), wait);
  const began = performance.now();
  const frame = (now) => {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.vy += 0.045; s.vx *= 0.985; s.vy *= 0.985; s.life -= 0.013;
      if (s.life <= 0) continue;
      g.globalAlpha = s.life;
      g.fillStyle = s.colour;
      g.beginPath(); g.arc(s.x, s.y, 2.6 * s.life + 0.6, 0, Math.PI * 2); g.fill();
    }
    if (now - began < 3200) requestAnimationFrame(frame);
    else sky.remove();
  };
  requestAnimationFrame(frame);
}

// ---- supporter edition
const paySheet = $('paySheet');
function renderSupporter() {
  const on = isSupporter();
  $('support').hidden = on || !supporterOffered;
  $('signField').hidden = !on;
  $('saveSupport').hidden = on || !supporterOffered;
  if (on) $('sign').value = signature();
}
function openPay() {
  step('pay_open');
  $('payGo').hidden = !STORE_SETUP.checkout;
  $('paySoon').hidden = Boolean(STORE_SETUP.checkout);
  if (STORE_SETUP.checkout) $('payGo').href = STORE_SETUP.checkout;
  $('payGo').onclick = () => step('pay_go');
  $('payNote').textContent = '';
  paySheet.hidden = false;
}
$('support').addEventListener('click', openPay);
$('saveSupport').addEventListener('click', () => { closeSheet(); openPay(); });
$('payClose').addEventListener('click', () => { paySheet.hidden = true; });
$('payForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('payUnlock').disabled = true;
  $('payNote').textContent = t('payChecking');
  const problem = await unlock($('payCode').value);
  $('payUnlock').disabled = false;
  if (problem) { $('payNote').textContent = t(problem); return; }
  paySheet.hidden = true;
  $('payCode').value = '';
  hello(supporterKey());
  renderSupporter();
  paint();
  say(t('payThanks'));
  step('unlocked');
  celebrate();
  $('sign').focus();
});
$('sign').addEventListener('input', () => { setSignature($('sign').value); paint(); });
renderSupporter();

// ---- video downloads, invites, gift passes and the shared board
const clubSheet = $('clubSheet');
const ROUND_KM = 40075;
// Where everyone's distance is heading next, nearest first. Rough distances from Earth (planets near their closest).
const NEXT_STOPS = [['moon', 384400], ['venus', 41e6], ['mars', 55e6], ['sun', 149.6e6], ['jupiter', 630e6], ['saturn', 1280e6], ['neptune', 4300e6]];
// One wording for video everywhere: the first is free, after that a video pass opens 24 hours.
const passLabel = () => (club.free ? t('videoFree') : club.credits ? t('videoLeft', { n: club.credits }) : t('videoNone'));
function passEnds() {
  const end = new Date(club.passUntil), time = `${end.getHours()}:${String(end.getMinutes()).padStart(2, '0')}`;
  return `${t(end.getDate() === new Date().getDate() ? 'today' : 'tomorrow')} ${time}`;
}
function openClub() {
  step('club_open');
  $('clubTitle').textContent = t(club && !club.free && !club.credits && !videoOpen() ? 'clubOut' : 'clubTitle');
  const cap = club ? club.inviteCap : 5, got = club ? club.invited : 0;
  $('clubDots').replaceChildren(...Array.from({ length: cap }, (_, i) => {
    const dot = document.createElement('i');
    if (i < got) dot.className = 'on';
    return dot;
  }));
  $('clubCount').textContent = t('clubCount', { a: got, cap });
  $('clubSupport').hidden = isSupporter() || !supporterOffered;
  clubSheet.hidden = false;
}
function renderClub() {
  const supporter = isSupporter();
  $('clubOpen').hidden = !club || supporter;
  if (club) {
    $('clubRowSub').textContent = t('clubRowSub', { a: club.invited, cap: club.inviteCap });
    $('clubRowSide').textContent = videoOpen() ? t('clubOpenDay', { when: passEnds() }) : passLabel();
  }
  $('giftMake').hidden = !club || !club.supporter;
  if (club) {
    $('giftMake').textContent = club.giftsLeft ? t('giftMake', { n: club.giftsLeft }) : t('giftNone');
    $('giftMake').disabled = !club.giftsLeft;
  }
  const total = club && club.total;
  $('board').hidden = !total || !total.travellers;
  if (total && total.travellers) {
    const [place, goal] = NEXT_STOPS.find(([, km]) => total.km < km) || NEXT_STOPS.at(-1);
    const share = (total.km / goal) * 100;
    const laps = total.km / ROUND_KM;
    $('boardText').textContent = t(total.travellers === 1 ? 'boardOne' : 'board', { n: nf.format(total.travellers), km: nf.format(total.km), laps: laps < 10 ? laps.toFixed(1) : nf.format(Math.round(laps)) });
    $('boardNext').textContent = t('boardNext', { place: t(`place.${place}`), pct: share < 10 ? share.toFixed(1) : Math.round(share) });
    $('boardBar').style.width = `${Math.max(2, Math.min(100, share))}%`;
  }
  renderControls();
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); say(done); }
  catch { try { prompt(t('copyPrompt'), text); } catch { say(text, 20000); } } // last resort: show it
}
$('clubOpen').addEventListener('click', openClub);
$('clubClose').addEventListener('click', () => { clubSheet.hidden = true; });
$('clubSupport').addEventListener('click', () => { clubSheet.hidden = true; openPay(); });
$('clubCopy').addEventListener('click', async () => { step('share'); wr('share'); await copy(shareLink(), t('clubCopied')); clubSheet.hidden = true; });
$('giftMake').addEventListener('click', async () => {
  const token = await newGift();
  if (!token) return renderClub();
  const link = new URL(shareLink());
  link.hash = `${link.hash.slice(1)}&g=${token}`;
  copy(String(link), t('giftCopied'));
});
// A saved picture or video counts the trip on the board, and settles a friend's invite.
// How long the trips are: up to five stops, six to ten, or more. Only the size group is counted.
const stopsGroup = () => (state.stops.length <= 5 ? '5' : state.stops.length <= 10 ? '10' : 'more');
async function saved(kind) {
  step(kind); wr('save'); step(`save_stops_${stopsGroup()}`); if (byFriend()) step(`rv_${RV}_save`);
  if (kind === 'video' && !isSupporter()) { // how many make a second video inside the 24 hours one pass opens
    const last = Number(localStorage.getItem('travel-year:video-at')) || 0;
    if (Date.now() - last < 24 * 60 * 60 * 1000) step('video_again');
    localStorage.setItem('travel-year:video-at', String(Date.now()));
  }
  if (source.startsWith('s_')) step(`${source}_save`);
  setTimeout(offerLink, 1500);
  const answer = await made(timeline.stats.km);
  if (answer && answer.thanked) say(t('thanked'));
}

// ---- right after a save, the moment people post it: hand them their link to post with it
// A sharing experiment: for half of the browsers (group b) the card after a save also opens Threads' own composer
// with the sentence and the link already written, so the post carries a link people can tap. Drawn once and
// kept, counted apart. On this computer ?threads=1 picks b and ?threads=0 picks a.
const TH = (() => {
  const forced = ON_THIS_COMPUTER && new URLSearchParams(location.search).get('threads');
  if (forced !== null && forced !== false) return forced === '0' ? 'a' : 'b';
  let arm = null;
  try { arm = localStorage.getItem('travel-year:th'); } catch { /* private mode */ }
  if (arm !== 'a' && arm !== 'b') {
    arm = Math.random() < 0.5 ? 'a' : 'b';
    try { localStorage.setItem('travel-year:th', arm); } catch { /* keeps this visit's draw only */ }
  }
  return arm;
})();
const TO_THREADS = TH === 'b';
const canSend = () => TO_THREADS;
let spreadDue = false;
function offerLink() {
  if (recording) return;
  if (!sheet.hidden) { spreadDue = true; return; } // on a phone, wait until the saved picture is put away
  spreadDue = false;
  step('spread_shown'); step(`th_${TH}_shown`);
  $('opinion').hidden = true;
  $('spreadQ').textContent = t(TO_THREADS ? 'spreadThreadsQ' : canSend() ? 'spreadSendQ' : 'spreadQ');
  $('spreadSend').hidden = !canSend();
  $('spreadSend').textContent = t(TO_THREADS ? 'spreadThreads' : 'spreadSend');
  $('spread').classList.toggle('threads', TO_THREADS);
  $('spread').classList.toggle('sends', canSend());
  $('spreadWhy').textContent = t(TO_THREADS ? 'spreadThreadsWhy' : clubOn ? 'spreadWhy' : 'spreadWhyPlain');
  $('spreadCopy').hidden = false;
  $('spreadCopy').lastChild.textContent = t(canSend() ? 'spreadCopyShort' : 'spreadCopy');
  $('spreadSkip').textContent = t('spreadSkip');
  const back = !TO_THREADS && chasing(), lines = back && sendBackLines(back, timeline.stats, lang);
  if (lines) [$('spreadQ').textContent, $('spreadWhy').textContent] = lines;
  $('spread').hidden = false;
}
$('spreadCopy').append(document.createElement('span'));
$('spreadSkip').addEventListener('click', () => { $('spread').hidden = true; setTimeout(askOpinion, 900); });
$('spreadSend').addEventListener('click', () => {
  step('spread_send'); step(`th_${TH}_send`); step('share'); wr('share'); if (byFriend()) step(`rv_${RV}_share`);
  const text = captionLine(timeline.stats, state.year, lang, WORLD, FLATTER);
  const post = `https://www.threads.net/intent/post?text=${encodeURIComponent(`${text}\n${shareLink()}`)}`;
  // Inside another app's browser a new window is often refused, so the page itself goes there.
  if (IN_APP) location.href = post; else window.open(post, '_blank', 'noopener');
  $('spread').hidden = true; setTimeout(askOpinion, 900);
});
$('spreadCopy').addEventListener('click', async () => {
  step('spread_copy'); step(`th_${TH}_copy`); step('share'); wr('share'); if (byFriend()) step(`rv_${RV}_share`);
  const back = chasing();
  try { await navigator.clipboard.writeText(back ? sendBackText(back, timeline.stats, state.year, lang, shareLink()) : shareLink()); }
  catch { $('spread').hidden = true; return copy(shareLink(), t('copied')); }
  $('spreadQ').textContent = t('spreadDone');
  $('spreadWhy').textContent = t('spreadHow');
  $('spreadCopy').hidden = true;
  $('spreadSend').hidden = true;
  $('spreadSkip').textContent = t('spreadOk');
});

// ---- one question, once, after the first save: did it turn out well?
const OPINION_KEY = 'travel-year:asked';
// A question, once, before anything is built: which paid extra would people pick? Nothing is sold here;
// only the choice is counted. Asked once in each browser, after a save.
const WANT = true;
const WANT_KEY = 'travel-year:want';
const WANT_SHOWS = 4; // how many of the twenty one person sees
const wantCode = (i) => String(i + 1).padStart(2, '0');
function askWant() {
  localStorage.setItem(WANT_KEY, '1');
  step('want_shown');
  $('wantQ').textContent = t('wantQ');
  $('wantWhy').textContent = t('wantWhy');
  const order = WANTS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  $('wantList').replaceChildren(...order.slice(0, WANT_SHOWS).map((i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.want = wantCode(i); b.textContent = WANTS[i][lang === 'zh' ? 0 : 1];
    step(`want_s_${wantCode(i)}`);
    return b;
  }));
  $('wantText').placeholder = t('wantOwn'); $('wantText').setAttribute('aria-label', t('wantOwn')); $('wantText').value = '';
  $('wantSend').textContent = t('wantSend');
  $('wantNone').textContent = t('wantNone');
  $('wantList').hidden = false; $('wantForm').hidden = false; $('wantNone').hidden = false;
  $('want').hidden = false;
}
function wantThanks() {
  $('wantQ').textContent = t('wantThanks');
  $('wantWhy').textContent = t('wantLater');
  $('wantList').hidden = true; $('wantForm').hidden = true; $('wantNone').hidden = true;
  setTimeout(() => { $('want').hidden = true; }, 2600);
}
$('wantList').addEventListener('click', (e) => {
  const pick = e.target.closest('button'); if (!pick) return;
  step(`want_p_${pick.dataset.want}`);
  wantThanks();
});
$('wantForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('wantText').value.trim(); if (!text) return;
  step('want_own'); sendNote(`[want] ${text}`, lang);
  wantThanks();
});
$('wantNone').addEventListener('click', () => { step('want_none'); $('want').hidden = true; });
function askOpinion() {
  if (WANT && clubOn && !localStorage.getItem(WANT_KEY) && !recording && sheet.hidden && $('spread').hidden) return askWant();
  if (!clubOn || localStorage.getItem(OPINION_KEY) || recording) return;
  if (!sheet.hidden || !$('spread').hidden) return;
  localStorage.setItem(OPINION_KEY, '1');
  step('asked');
  $('opinionPick').hidden = false;
  $('opinionForm').hidden = true;
  $('opinionQ').textContent = t('opinionQ');
  $('opinion').hidden = false;
}
const closeOpinion = () => { $('opinion').hidden = true; };
$('opinionSkip').addEventListener('click', closeOpinion);
$('opinionYes').addEventListener('click', () => {
  step('like');
  closeOpinion();
  say(t('opinionLiked'), 9000, { label: t('share'), run: () => { step('share'); wr('share'); copy(shareLink(), t('copied')); } });
});
$('opinionNo').addEventListener('click', () => {
  step('meh');
  $('opinionQ').textContent = t('opinionWhat');
  $('opinionPick').hidden = true;
  $('opinionForm').hidden = false;
  $('opinionText').focus();
});
$('opinionForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('opinionText').value.trim();
  if (text) sendNote(text, lang);
  $('opinionText').value = '';
  closeOpinion();
  say(t(text ? 'opinionSent' : 'opinionLater'));
});
if (clubOn) {
  $('payItemClub').hidden = false;
  document.querySelector('.pay-lead[data-t="payLead"]').textContent = t('payLeadClub');
  onClub(renderClub);
  step('visit'); if (state.sample) { step('fresh'); }
if (IN_APP) { step('inapp'); if (state.sample) step('fresh_app'); } // opened inside another app's own browser
  if (state.sample) { // where do newcomers who never add a city stop? stayed, touched the page, tried the search box
    setTimeout(() => { if (document.visibilityState === 'visible') step('fresh_5s'); }, 5000);
    addEventListener('pointerdown', () => step('fresh_touch'), { once: true });
    addEventListener('scroll', () => step('fresh_touch'), { once: true, capture: true });
    search.addEventListener('focus', () => step('fresh_search'), { once: true });
  }
  if (state.sample || source.startsWith('s_')) step(source); // a tagged link counts even when it carries a trip
  step(`bl_${(navigator.language || 'xx').toLowerCase().split('-').slice(0, 2).join('-')}`);
step(cameByLink ? 'via_link' : 'via_bare'); step(lang); step(PHONE ? 'phone' : 'desktop'); // ride along with the hello below
  hello(supporterKey()).then((answer) => {
    if (!answer) return;
    if (answer.near) setHome(answer.near);
    document.querySelector('.credits').innerHTML = t('creditsClub');
    if (answer.gifted) say(t('gifted'));
    else if (answer.giftGone) say(t('giftGone'));
    else if (answer.joined) say(t('joined'));
  });
}

$('png').addEventListener('click', async () => {
  step('tap_image'); // asked for it, whether or not the file then reaches them
  if (playing) stop(); // the picture is the finished poster, not a frame from the middle
  full = true; paint();
  const picture = await makeImage(canvas);
  full = false; paint();
  hand(picture, fileName('png'), t('imageSaved'));
  saved('image');
});
$('video').addEventListener('click', async () => {
  if (recording) return stop();
  if (playing) stop(); // the preview makes way for the recording
  step('tap_video');
  if (clubOn && !isSupporter() && !(await mayRecord())) { step('video_blocked'); return openClub(); }
  let recorder, score = null;
  try {
    full = true; paint(); // the recording takes its size from the canvas
    if (SOUND) { try { score = makeScore(timeline, COVER); } catch { score = null; } }
    try { recorder = recordVideo(canvas, 30, score && score.track); }
    catch (e) { if (!score) throw e; score.stop(); score = null; recorder = recordVideo(canvas); } // no format for sound here: a silent video, as before
    if (SOUND) step(score ? 'sn_b_on' : 'sn_b_off');
  } catch {
    full = false; paint();
    return say(t('noVideo'));
  }
  recording = true;
  say(t('recordingNote', { n: Math.ceil(timeline.total) }), timeline.total * 1000);
  let finished = false;
  onStop = async () => {
    recording = false; full = false;
    const blob = await recorder.finish(finished);
    if (score) score.stop();
    if (blob) { hand(blob, fileName(recorder.ext), t('videoSaved', { ext: recorder.ext.toUpperCase() })); saved('video'); step(`sn_${SN}_video`); }
    else say(t('recordingCancelled'));
  };
  play();
  const total = timeline.total + COVER;
  let frames = 0; // how smoothly this device drew while recording, counted in three buckets
  const watch = () => {
    if (!recording) return;
    frames++;
    if ((performance.now() - playStart) / 1000 >= total - 0.05) { finished = true; const fps = frames / total; const how = fps >= 45 ? 'hi' : fps >= 24 ? 'mid' : 'lo'; if (SOUND_TEST === '1' || SOUND_TEST === '0') step(`sn_test${SOUND_TEST}_rec_${how}`); else step(`sn_${SN}_rec_${how}`); }
    else requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
});

// ---------------------------------------------------------------- drag the globe to frame the still picture

const hint = $('hint');
// Canvas pixel under the pointer -> the city a tap there would add (still picture only).
function cityUnder(e) {
  const box = canvas.getBoundingClientRect();
  const frame = stillFrame();
  const at = globeAt(canvas.width, canvas.height, frame,
    ((e.clientX - box.left) * canvas.width) / box.width, ((e.clientY - box.top) * canvas.height) / box.height);
  return at && nearestCity(at[0], at[1], 2.5 / frame.zoom);
}
// A finger gives no preview of where it will land, so on a touch screen a tap only asks:
// the label stays put and a second tap on it adds the city. A mouse sees the label while
// hovering, so its click adds straight away.
let asking = null;
function stopAsking() { asking = null; hint.hidden = true; hint.classList.remove('ask'); }
function ask(city, e) {
  const box = $('stage').getBoundingClientRect();
  asking = city;
  hint.textContent = `＋ ${lang === 'zh' && city.zh ? `${city.zh} ${city.name}` : city.name}`;
  hint.classList.add('ask');
  hint.hidden = false;
  const half = hint.offsetWidth / 2 + 8;
  hint.style.left = `${clamp(e.clientX - box.left, half, box.width - half)}px`;
  hint.style.top = `${Math.max(64, e.clientY - box.top)}px`;
}
hint.addEventListener('click', () => { const city = asking; stopAsking(); if (city) { manual = stillFrame().center; addOne(city); } });
document.addEventListener('pointerdown', (e) => { if (asking && e.target !== hint) stopAsking(); }, true);

function showHint(e) {
  if (asking) return;
  const city = !playing && !dragFrom?.moved && cityUnder(e);
  hint.hidden = !city;
  if (!city) return;
  const box = $('stage').getBoundingClientRect();
  hint.textContent = `＋ ${lang === 'zh' && city.zh ? `${city.zh} ${city.name}` : city.name}`;
  hint.style.left = `${e.clientX - box.left}px`;
  hint.style.top = `${e.clientY - box.top}px`;
}

canvas.addEventListener('pointerdown', (e) => {
  if (recording) return;
  if (playing) return stop(); // touching the picture stops the preview so it can be edited
  canvas.setPointerCapture(e.pointerId);
  const frame = stillFrame();
  dragFrom = { x: e.clientX, y: e.clientY, at: lonLat(frame.center), zoom: frame.zoom, moved: false };
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragFrom) return showHint(e);
  if (!dragFrom.moved && Math.hypot(e.clientX - dragFrom.x, e.clientY - dragFrom.y) < 6) return; // still a tap
  dragFrom.moved = true;
  hint.hidden = true;
  canvas.classList.add('turning');
  const k = 70 / (Math.min(canvas.clientWidth, canvas.clientHeight) * 0.42 * dragFrom.zoom);
  manual = vec(dragFrom.at[0] - (e.clientX - dragFrom.x) * k, clamp(dragFrom.at[1] + (e.clientY - dragFrom.y) * k, -85, 85));
  paint();
});
canvas.addEventListener('pointerup', (e) => {
  const tap = dragFrom && !dragFrom.moved;
  const city = tap && cityUnder(e);
  dragFrom = null;
  canvas.classList.remove('turning');
  if (city && e.pointerType !== 'mouse') { ask(city, e); paint(); }
  else if (city) { // a click on the globe adds the city there, without turning the view away
    manual = stillFrame().center;
    addOne(city);
  } else paint();
});
canvas.addEventListener('pointercancel', () => { dragFrom = null; canvas.classList.remove('turning'); paint(); });
canvas.addEventListener('pointerleave', () => { if (!asking) hint.hidden = true; });

// ---------------------------------------------------------------- go

renderGuest();
renderList();
renderPicker();
renderControls();
paint();
// How fast the page was, counted in buckets: only the bucket is sent, never a time or anything about the device.
{ // from the tap on the link until this file has run and the first picture is drawn
  const ready = performance.now() / 1000;
  step(`ld_${ready < 1 ? '1' : ready < 2 ? '2' : ready < 4 ? '4' : ready < 8 ? '8' : 'x'}`);
}
// ...and how smoothly the first two seconds of the opening animation ran.
function countFrames() {
  if (document.hidden) return;
  let frames = 0;
  const from = performance.now();
  const count = (now) => {
    frames++;
    if (now - from < 2000) return requestAnimationFrame(count);
    const fps = (frames * 1000) / (now - from);
    if (!document.hidden && playing) { const smooth = fps >= 50 ? 'hi' : fps >= 30 ? 'mid' : fps >= 15 ? 'lo' : 'x'; step(`fps_${smooth}`); }
  };
  requestAnimationFrame(count);
}
// Open with the animation rather than a still picture, unless the person prefers less motion.
document.fonts.load("700 100px 'Archivo Variable'").then(() => {
  paint();
  const still = sessionStorage.getItem('travel-year:still'); // the page reloaded only to change language
  sessionStorage.removeItem('travel-year:still');
  if (timeline.legs.length && !still && !matchMedia('(prefers-reduced-motion: reduce)').matches) { play(); countFrames(); }
});

// Local preview only: stand in for the visitor's place, which this computer's backend does not give.
if (SEED !== null && SEED !== false && SEED !== '0') setHome(/^-?[\d.]+,-?[\d.]+$/.test(SEED) ? SEED.split(',').map(Number) : [121.56, 25.04]);

if (LITE) addEventListener('resize', () => { if (!playing) paint(); });
