import { lang } from './i18n.js';
// Video passes, invite codes, gift links and the shared distance board: the browser's side
// of the small service in api/. The rules live there; this file only asks and remembers.
//
// If the service is not set up or cannot be reached, everything stays open: nobody is
// stopped from downloading a video because a server is having a bad day.

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const API = LOCAL ? 'http://localhost:8787' : 'https://travel-year-api.travelyear.workers.dev';
export const clubOn = Boolean(API);
// Read before the address is tidied: did this visit come through someone's trip, invite or pass link,
// or to the plain address (typed from a poster, or a bare link)?
export const cameByLink = /[#&?](go|trip|r|g)=/.test(location.href);

// Where this visit came from, as a step name: a short tag on the link (?s=t1) says which post,
// otherwise the app or site that opened the page. Counted, never stored with anything else.
export const source = (() => {
  const tag = new URLSearchParams(location.search).get('s') || '';
  if (/^[a-z]\d{1,2}$/.test(tag)) return `s_${tag}`;
  const ua = navigator.userAgent;
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch { /* no referrer */ }
  // Sent here by an AI assistant's answer: its site is the referrer, or it says so in utm_source.
  const sent = `${host} ${new URLSearchParams(location.search).get('utm_source') || ''}`.toLowerCase();
  const ai = [['gpt', /chatgpt\.com|openai\.com/], ['gemini', /gemini\.google\.com/], ['pplx', /perplexity\.ai/], ['claude', /claude\.ai/], ['copilot', /copilot\.microsoft\.com/], ['grok', /grok\.com|x\.ai$/]].find(([, re]) => re.test(sent));
  if (ai) return `from_${ai[0]}`;
  if (/Barcelona/.test(ua) || /threads\.(net|com)$/.test(host)) return 'from_threads';
  if (/Instagram/.test(ua) || /instagram\.com$/.test(host)) return 'from_ig';
  if (/FBAN|FBAV|FB_IAB|FB4A/.test(ua) || /facebook\.com$|fb\.me$/.test(host)) return 'from_fb';
  if (/Line\//.test(ua) || /line\.me$/.test(host)) return 'from_line';
  return host && host !== location.hostname ? 'from_web' : 'from_none';
})();

const ID_KEY = 'travel-year:device';
const ARRIVED_KEY = 'travel-year:arrived';

// A friend's code (r) or a gift (g) can ride in the link next to a trip. Take them out of
// the address now and keep them until the service has heard about them.
const arrived = (() => {
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(ARRIVED_KEY)) || {}; } catch { /* nothing kept */ }
  const hash = new URLSearchParams(location.hash.slice(1));
  const query = new URLSearchParams(location.search);
  let found = false;
  for (const q of [hash, query]) {
    for (const [param, name] of [['r', 'ref'], ['g', 'gift']]) {
      const value = q.get(param);
      if (value) { kept[name] = value.slice(0, 20).toUpperCase(); q.delete(param); found = true; }
    }
  }
  if (found) {
    localStorage.setItem(ARRIVED_KEY, JSON.stringify(kept));
    history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}${hash.size ? `#${hash}` : ''}`);
  }
  return kept;
})();

function deviceId() {
  let id = localStorage.getItem(ID_KEY);
  if (!/^[0-9a-f-]{36}$/.test(id || '')) {
    id = crypto.randomUUID();
    localStorage.setItem(ID_KEY, id);
  }
  return id;
}

// The invite code is made up here, so a link can carry it before the service has stored
// anything about this browser. The service may answer with a different one if it was taken.
const CODE_KEY = 'travel-year:code';
function myCode() {
  let code = localStorage.getItem(CODE_KEY);
  if (!/^[A-Z2-9]{6}$/.test(code || '')) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => letters[b % letters.length]).join('');
    localStorage.setItem(CODE_KEY, code);
  }
  return code;
}

// ---- anonymous step counts: how many browsers got as far as each step, nothing about who.
// A step is reported once a day per browser, and rides along with the next call when it can.
const STEP_KEY = 'travel-year:steps';
const queue = [];
let flushTimer;
function reported() {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const kept = JSON.parse(localStorage.getItem(STEP_KEY));
    if (kept && kept.day === day && Array.isArray(kept.done)) return kept;
  } catch { /* start a new day */ }
  return { day, done: [] };
}
const takeSteps = () => queue.splice(0);
// Browsers driven by a program (link scanners, test tools) are not visitors: they are counted once as 'auto' and
// nothing else. So is a browser that once opened the page with ?nocount=1, which is how our own testing stays out.
const QUIET = (() => {
  try {
    const asked = new URLSearchParams(location.search).get('nocount');
    if (asked === '1') localStorage.setItem('travel-year:nocount', '1');
    if (asked === '0') localStorage.removeItem('travel-year:nocount');
    if (localStorage.getItem('travel-year:nocount')) return 'own';
  } catch { /* private mode */ }
  return navigator.webdriver || /HeadlessChrome|Lighthouse|bot\b|crawl|spider|facebookexternalhit|meta-external/i.test(navigator.userAgent) ? 'auto' : '';
})();
function flushSteps() {
  clearTimeout(flushTimer);
  if (!clubOn || !queue.length) return;
  // text/plain keeps this a "simple" request: no preflight, and it survives the page closing
  fetch(`${API}/step`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ steps: takeSteps() }) }).catch(() => {});
}
// These are also counted per page language (fresh_zh, share_en…), to compare how the two groups get on.
const BY_LANG = ['fresh', 'fresh_city1', 'city3', 'watched', 'image', 'video', 'share', 'via_link'];
export function step(name) {
  if (!clubOn) return;
  if (QUIET && name !== QUIET) return;
  if (BY_LANG.includes(name)) step(`${name}_${lang}`);
  const kept = reported();
  if (kept.done.includes(name)) return;
  kept.done.push(name);
  try { localStorage.setItem(STEP_KEY, JSON.stringify(kept)); } catch { /* private mode: count it anyway */ }
  queue.push(name);
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flushSteps, 20000); // leaving the page sends them sooner
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSteps(); });
// A sentence the visitor chose to send about what was missing. No id goes with it.
export function sendNote(text, lang) {
  if (!clubOn) return;
  fetch(`${API}/note`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ text, lang, steps: takeSteps() }) }).catch(() => {});
}

export let club = null; // the service's latest answer, or null before the first one
const listeners = [];
export const onClub = (fn) => listeners.push(fn);

async function ask(name, body = {}) {
  if (!clubOn) return null;
  try {
    const res = await fetch(`${API}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' }, // a "simple" request: the browser skips the extra preflight call
      body: JSON.stringify({ id: deviceId(), code: myCode(), ...body, steps: takeSteps() }),
    });
    if (!res.ok) return null;
    club = await res.json();
    if (club.code) localStorage.setItem(CODE_KEY, club.code);
    for (const fn of listeners) fn(club);
    return club;
  } catch {
    return null;
  }
}

// Say hello on every visit, and again when the supporter key changes.
export async function hello(key = '') {
  const answer = await ask('hello', { ...arrived, key });
  if (answer) { delete arrived.ref; delete arrived.gift; localStorage.removeItem(ARRIVED_KEY); }
  return answer;
}
// A picture or video was saved: `km` is the length of the trip in it.
export const made = (km) => ask('made', { km: Math.round(km) });
// May a video be recorded now? Only a clear "no" from the service stops it.
export async function mayRecord() {
  const answer = await ask('video');
  return !answer || answer.ok !== false;
}
// A supporter's gift: resolves with the token to put in a link, or null when today's are gone.
export async function newGift() {
  const answer = await ask('gift');
  return answer ? answer.token : null;
}
// What to add to a link so the service knows who sent the visitor.
export const inviteParam = () => (clubOn ? (club && club.code) || myCode() : '');
// Does the next video cost something the visitor may not have?
export const videoOpen = () => !club || club.supporter || club.passUntil > Date.now();
if (QUIET) step(QUIET); // 'auto' or 'own': how many of these there are, and nothing more about them
