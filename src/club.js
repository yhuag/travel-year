// Video passes, invite codes, gift links and the shared distance board: the browser's side
// of the small service in api/. The rules live there; this file only asks and remembers.
//
// If the service is not set up or cannot be reached, everything stays open: nobody is
// stopped from downloading a video because a server is having a bad day.

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const API = LOCAL ? 'http://localhost:8787' : 'https://travel-year-api.travelyear.workers.dev';
export const clubOn = Boolean(API);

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

export let club = null; // the service's latest answer, or null before the first one
const listeners = [];
export const onClub = (fn) => listeners.push(fn);

async function ask(name, body = {}) {
  if (!clubOn) return null;
  try {
    const res = await fetch(`${API}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: deviceId(), ...body }),
    });
    if (!res.ok) return null;
    club = await res.json();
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
export const inviteParam = () => (club ? club.code : '');
// Does the next video cost something the visitor may not have?
export const videoOpen = () => !club || club.supporter || club.passUntil > Date.now();
