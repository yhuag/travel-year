// City search. Matches English names, Chinese names, country names and airport codes.
import rows from './data/cities.json';
import aliases from './data/aliases.js';
import airports from './data/airports.js';
import places from './data/places.json'; // every scheduled airport, and the small places and islands they serve

const zhRegion = new Intl.DisplayNames(['zh-Hant'], { type: 'region' });
const enRegion = new Intl.DisplayNames(['en'], { type: 'region' });
// lower-case, no accents, 臺 = 台, curly apostrophes straightened
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/臺/g, '台').replace(/[’‘]/g, "'").toLowerCase().trim();
const safe = (fn, cc) => { try { return fn.of(cc) || cc; } catch { return cc; } };

export const countryZh = (cc) => safe(zhRegion, cc);
export const countryEn = (cc) => safe(enRegion, cc);

// More to search, loaded later (see the end of this file). Declared here because the search below runs while this file loads.
let more = null;
let wide = false; // whether searches may use it, and may pick places out of a sentence
let exactNames = null;

const byKey = new Map();
const index = rows.map(([name, cc, lat, lon, pop, zhName = '']) => {
  // hand-written aliases win over the Wikidata name and may list several spellings
  // a leading "!" drops the Wikidata name, for a city that shares it with a better-known one
  const [rawZh = '', en] = aliases[`${name}|${cc}`] || [];
  const aliasZh = rawZh.replace(/^!/, '');
  const zhWords = [...new Set([...aliasZh.split(' '), rawZh.startsWith('!') ? '' : zhName].filter(Boolean).map(norm))];
  const display = en || name;
  const entry = {
    city: { name: display, zh: zhWords[0] || '', cc, lat, lon },
    pop,
    keys: [...new Set([norm(display), norm(name)])],
    zh: zhWords,
    country: [norm(countryEn(cc)), norm(countryZh(cc))],
  };
  byKey.set(`${name}|${cc}`, entry);
  return entry;
});
for (const [name, cc, lat, lon, zh = ''] of places.extra) {
  const names = zh.split(' ').filter(Boolean); // the first is shown; the others are other ways people write it
  index.push({ city: { name, zh: names[0] || '', cc, lat, lon }, pop: 0, keys: [norm(name)], zh: names.map(norm), country: [] });
}

export function searchCities(query, limit = 8) {
  const q = norm(query);
  if (!q) return [];
  const hits = [];
  // "SAN" typed in capitals means the airport; "san" is more likely the start of San Francisco
  const code = /^[a-z]{3}$/.test(q) && q.toUpperCase();
  const airport = code && (byKey.get(airports[code]) || index[places.codes[code]]); // the hand-picked city for big airports first
  const airportScore = /^[A-Z]{3}$/.test(query.trim()) ? -1.5 : 0.5;
  for (let i = 0; i < index.length; i++) {
    const e = index[i];
    let score = -1;
    if (e.keys.includes(q) || e.zh.includes(q)) score = -1;
    else if (e === airport) score = airportScore;
    else if (e.keys.some((k) => k.startsWith(q)) || e.zh.some((z) => z.startsWith(q))) score = 0;
    else if (e.keys.some((k) => k.includes(' ' + q)) || e.zh.some((z) => z.includes(q))) score = 1;
    else if (e.country.some((c) => c.startsWith(q))) score = 2;
    else continue;
    // rows are sorted by population, so i breaks ties in favour of bigger cities
    hits.push([score, i]);
  }
  if (!hits.length) { const wider = searchMore(q, limit); if (wider.length) return wider; }
  // Nothing matched: forgive one slip of the finger ("tokyoo", "pairs", "londn"), two in a long name.
  if (!hits.length && /^[a-z' -]{4,}$/.test(q)) {
    const slips = q.length >= 8 ? 2 : 1;
    for (let i = 0; i < index.length; i++) {
      let best = 9;
      for (const k of index[i].keys) if (Math.abs(k.length - q.length) <= slips) best = Math.min(best, typos(q, k, slips));
      if (best <= slips) hits.push([best, i]);
    }
  }
  hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = hits.slice(0, limit).map(([, i]) => index[i].city);
  // "OCA" in capitals is an airport code even when towns begin with those letters
  const rare = !airport && wide && more && /^[A-Z]{3}$/.test(query.trim()) && more.codes[query.trim()];
  return rare ? [rare, ...out.filter((c) => c !== rare)].slice(0, limit) : out;
}
// How many slips apart two words are (a letter added, dropped, changed, or two swapped); anything over `max` returns max + 1.
function typos(a, b, max) {
  let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1));
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      row.push(v);
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev2 = prev; prev = row;
  }
  return prev[b.length];
}

// ---------------------------------------------------------------- picking

// One-tap cities, grouped the way people think about trips.
const QUICK = {
  亞洲: '台北 東京 大阪 福岡 札幌 那霸 首爾 釜山 香港 澳門 上海 北京 新加坡 曼谷 吉隆坡 胡志明市 河內 馬尼拉 雅加達 峇里島 德里 杜拜',
  歐洲: '倫敦 巴黎 阿姆斯特丹 布魯塞爾 法蘭克福 慕尼黑 柏林 蘇黎世 維也納 布拉格 羅馬 米蘭 巴塞隆納 馬德里 里斯本 哥本哈根 斯德哥爾摩 赫爾辛基 都柏林 伊斯坦堡',
  美洲: '紐約 波士頓 芝加哥 洛杉磯 舊金山 西雅圖 拉斯維加斯 檀香山 溫哥華 多倫多 墨西哥城 聖保羅',
  其他: '雪梨 墨爾本 奧克蘭 開羅 開普敦 奈洛比',
};
export const quickPicks = Object.entries(QUICK).map(([region, names]) => ({
  region,
  cities: names.split(' ').map((n) => searchCities(n, 1)[0]).filter(Boolean),
}));

const favourites = new Set(quickPicks.flatMap((g) => g.cities));

// The city someone most likely means when they tap the globe at (lon, lat):
// close to the tap, with bigger cities winning when several are nearby.
export function nearestCity(lon, lat, reach = 2.5) {
  let best = null, bestScore = Infinity;
  const shrink = Math.cos((lat * Math.PI) / 180);
  for (const e of index) {
    const dLat = e.city.lat - lat;
    if (dLat > reach || dLat < -reach) continue;
    let dLon = Math.abs(e.city.lon - lon);
    if (dLon > 180) dLon = 360 - dLon;
    const d = Math.hypot(dLat, dLon * shrink);
    if (d > reach) continue;
    // well-travelled cities get a head start over a bigger neighbour (Hong Kong over Shenzhen)
    const score = d / reach - 0.36 * Math.log10(Math.max(e.pop, 10) / 10) - (favourites.has(e.city) ? 0.15 : 0);
    if (score < bestScore) { bestScore = score; best = e.city; }
  }
  return best;
}

// ---------------------------------------------------------------- pasted itineraries

// "台北、東京、TPE-NRT → Paris" -> ["台北", "東京", "TPE", "NRT", "Paris"]
const SEPARATORS = /\s*[-=]+>\s*|[\n\r\t,，、;；>→➔⇒|/]+|\s+[-–—~～]+\s+|[–—～]+|\s+to\s+/i;
export function splitItinerary(text) {
  return text
    .split(SEPARATORS)
    .flatMap((part) => (/^\s*[A-Za-z]{3}(\s*-\s*[A-Za-z]{3})+\s*$/.test(part) ? part.toUpperCase().split('-') : [part]))
    .map((part) => part.replace(/^\s*\d+[.)、]\s*/, '').trim()) // drop "1." list numbers
    .filter((part) => part && !/^\d+$/.test(part));
}

// Turns pasted text into stops. Returns the cities found and the words that matched nothing.
export function parseItinerary(text) {
  const cities = [], missing = [];
  for (const word of splitItinerary(text)) {
    const several = extractPlaces(word); // a piece that names two or more places is a sentence, not one name
    let found = several.length >= 2 ? several : [searchCities(word, 1)[0]];
    // "東京 台北": a list split by spaces alone. Taken apart only when every piece is a city we know.
    if (!found[0]) { const named = extractPlaces(word); if (named.length) found = named; } // "then on to Paris"
    if (!found[0] && /\s/.test(word)) {
      // with the wider search every piece must be a whole name, so "we went" is not two towns
      const each = word.split(/\s+/).map((part) => (wide ? (exact().get(norm(part)) || {}).city : searchCities(part, 1)[0]));
      if (each.every(Boolean)) found = each;
    }
    if (!found[0]) { if (!(wide && /\s/.test(word))) missing.push(word); continue; } // with the wider search, leftover words of a sentence are not reported
    for (const city of found) if (cities.at(-1) !== city) cities.push(city); // "TPE-NRT, NRT-TPE" names Tokyo once
  }
  return { cities, missing };
}

// The city at exactly this spot, if we know one. Shared links carry only coordinates, so every
// name shown comes from our own data and never from the link.
export function cityAt(lat, lon) {
  let best = null, off = 0.02;
  for (const e of index) {
    const d = Math.abs(e.city.lat - lat) + Math.abs(e.city.lon - lon);
    if (d < off) { off = d; best = e.city; }
  }
  return best ? { ...best } : null;
}

// ---------------------------------------------------------------- more to search
// Japanese and Korean city names, well-known sights and the rarer airport codes (data/more.json, built by
// scripts/build-more.mjs). It is large, so it loads only once someone starts to search.
export function setWideSearch(on) { wide = on; }
export async function loadMore() {
  if (more) return;
  const data = (await import('./data/more.json')).default;
  const names = new Map();
  const put = (name, city) => { if (!names.has(name)) names.set(name, city); };
  for (const [row, list] of Object.entries(data.names)) for (const name of list) put(name, index[row].city);
  for (const [row, ...list] of data.sights) for (const name of list) put(name, index[row].city);
  const codes = {};
  for (const [code, row] of Object.entries(data.codes)) codes[code] = index[row].city;
  more = { names, list: [...names], codes };
  exactNames = null; // built again with these names in it
}
const beyondLatin = (s) => /[^\u0000-\u024f]/.test(s);
// A name, a reading or a sight: "とうきょう", "서울", "eiffel tower", "清水寺附近".
function searchMore(q, limit) {
  if (!wide || !more) return [];
  const out = new Set();
  const code = /^[a-z]{3}$/.test(q) && more.codes[q.toUpperCase()];
  if (code) out.add(code);
  const far = beyondLatin(q);
  if (q.length >= (far ? 2 : 4)) {
    const scored = [];
    for (const [name, city] of more.list) {
      if (name === q) scored.push([-1, 0, city]);
      else if (name.startsWith(q)) scored.push([0, name.length, city]);
      else if (name.length >= (beyondLatin(name) ? 2 : 6) && q.includes(name)) scored.push([1, -name.length, city]); // the sight inside "near the eiffel tower"
      else if (q.length >= (far ? 2 : 5) && name.includes(q)) scored.push([2, name.length, city]);
    }
    scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, , city] of scored) out.add(city);
  }
  return [...out].slice(0, limit);
}

// Every exact name we know, for picking places out of running text: cities (the bigger one wins a shared name),
// countries (which stand for their biggest city) and, once loaded, the names above.
function exact() {
  if (exactNames) return exactNames;
  const map = new Map(), seenCountry = new Set();
  const put = (name, hit) => { if (name && !map.has(name)) map.set(name, hit); };
  for (const e of index) {
    for (const k of e.keys) put(k, { city: e.city, pop: e.pop });
    for (const z of e.zh) put(z, { city: e.city, pop: e.pop });
  }
  for (const e of index) {
    if (seenCountry.has(e.city.cc) || !e.country.length) continue;
    seenCountry.add(e.city.cc);
    for (const c of e.country) put(c, { city: e.city, pop: e.pop, country: true });
  }
  if (more) for (const [name, city] of more.list) put(name, { city, pop: 999 });
  return (exactNames = map);
}
// English words that are also towns: never taken as a place on their own.
const PLAIN = new Set(('nice reading mobile split bath male many best orange university summer winter spring hope march may bar van sale most same can '
  + 'along bay lake mount saint san santa new north south east west central union victoria george david sun long home young the and for with from '
  + 'went trip flight then back last next year week month day days night nights visit visited flew fly stay stayed our was were are this that '
  + 'january february april june july august september october november december monday tuesday wednesday thursday friday saturday sunday '
  + 'city town airport international hotel beach island park street road station').split(' '));
// The places named in a sentence or a pasted line, in the order they appear: "flew from Taipei to Tokyo, then on to LAX".
export function extractPlaces(text) {
  if (!wide) return [];
  const names = exact(), found = [];
  const add = (hit) => { if (hit && (!found.length || found.at(-1).city !== hit.city)) found.push(hit); };
  for (const run of text.match(/[\p{Script=Latin}\p{M}'\u2019. -]+|[^\p{Script=Latin}\s\d\p{P}]+/gu) || []) {
    if (!beyondLatin(run.replace(/\p{M}/gu, ''))) {
      const words = run.split(/[\s.]+/).map((w) => w.replace(/^['\u2019-]+|['\u2019-]+$/g, '')).filter(Boolean);
      for (let i = 0; i < words.length; i++) {
        let hit = null, used = 1;
        for (let n = Math.min(4, words.length - i); n >= 2 && !hit; n--) {
          const got = names.get(norm(words.slice(i, i + n).join(' ')));
          if (got) { hit = got; used = n; }
        }
        const w = words[i];
        if (!hit && /^[A-Z]{3}$/.test(w)) {
          const city = (byKey.get(airports[w]) || index[places.codes[w]] || {}).city || (more && more.codes[w]);
          if (city) hit = { city };
        }
        if (!hit && w.length >= 3 && /^\p{Lu}/u.test(w) && !PLAIN.has(norm(w))) {
          const got = names.get(norm(w));
          if (got && (got.country || got.pop >= 50)) hit = got;
        }
        if (hit) { add(hit); i += used - 1; }
      }
    } else {
      const s = norm(run);
      for (let i = 0; i < s.length;) {
        let hit = null, used = 1;
        for (let n = Math.min(14, s.length - i); n >= 2 && !hit; n--) {
          const got = names.get(s.slice(i, i + n));
          if (got) { hit = got; used = n; }
        }
        if (hit) add(hit);
        i += used;
      }
    }
  }
  // A country stands in only when none of its cities was named.
  return found.filter((hit) => !hit.country || !found.some((other) => !other.country && other.city.cc === hit.city.cc)).map((hit) => hit.city);
}
