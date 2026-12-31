// Builds src/data/more.json, the search data that loads only when someone searches:
//   names  { row: [日本語, かな, 한국어, ...] }   Japanese and Korean names of cities (scripts/more-names.json)
//   sights [[row, name, name, ...]]              well-known sights and the city they stand in (scripts/sights.json)
//   codes  { IATA: row }                         airport codes without scheduled flights, which places.json leaves out
// `row` counts through cities.json first and places.json's extra after it.
//
//   node scripts/build-more.mjs path/to/airports.csv
import { readFileSync, writeFileSync } from 'node:fs';
import * as OpenCC from 'opencc-js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const cities = read('../src/data/cities.json'), places = read('../src/data/places.json');
const rows = [...cities.map(([name, cc, lat, lon, pop]) => ({ name, cc, lat, lon, pop })), ...places.extra.map(([name, cc, lat, lon]) => ({ name, cc, lat, lon, pop: 0 }))];
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/臺/g, '台').replace(/[’‘]/g, "'").toLowerCase().trim();
const toTraditional = OpenCC.Converter({ from: 'cn', to: 'twp' });
const km = (aLat, aLon, bLat, bLon) => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
// The place a point belongs to: the biggest city within 35 km, else the nearest listed place within `reach` km.
function rowFor(lat, lon, reach) {
  let big = -1, bigPop = 49, near = -1, nearKm = reach;
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i];
    if (Math.abs(c.lat - lat) > 1.2) continue;
    const d = km(lat, lon, c.lat, c.lon);
    if (d < 35 && c.pop > bigPop) { big = i; bigPop = c.pop; }
    if (d < nearKm) { near = i; nearKm = d; }
  }
  return big >= 0 ? big : near;
}

// ---- names
const rowOf = new Map(cities.map((c, i) => [`${c[0]}|${c[1]}`, i]));
const known = new Set();
for (const [name, , , , , zh] of cities) { known.add(norm(name)); if (zh) known.add(norm(zh)); }
for (const [name, , , , zh] of places.extra) { known.add(norm(name)); if (zh) known.add(norm(zh)); }
const short = (s) => s.replace(/[ _]*[（(].*$/, '').trim();
const variants = (s) => {
  const a = short(s);
  return [a, a.replace(/(特別市|広域市|特別自治市|都|市|區|区)$/, ''), a.replace(/(특별자치시|특별시|광역시|시|도)$/, ''), a.replace(/(とくべつし|し|と)$/, '')];
};
const names = {};
let nameCount = 0;
for (const [key, [ja, kana, ko]] of Object.entries(read('./more-names.json'))) {
  const row = rowOf.get(key);
  if (row === undefined) continue;
  const list = [...new Set([ja, kana, ko].filter(Boolean).flatMap(variants).map(norm))].filter((n) => n.length >= 2 && !known.has(n) && !/^[a-z0-9 .'-]+$/.test(n));
  if (list.length) { names[row] = list; nameCount += list.length; }
}

// ---- sights
const sights = [];
const taken = new Set();
for (const s of read('./sights.json').sort((a, b) => b.n - a.n)) {
  const row = rowFor(s.lat, s.lon, 90);
  if (row < 0) continue;
  const zh = [s.zt, ...(s.zx || []), s.zh && toTraditional(s.zh), s.zh].filter(Boolean);
  const list = [...new Set([s.en, ...zh, s.ja, s.ko].filter(Boolean).map(short).map(norm))]
    .filter((n) => n.length >= 2 && !known.has(n) && !taken.has(n) && !/^q\d+$/.test(n) && !(/^[a-z]/.test(n) && n.length < 5));
  if (!list.length) continue;
  list.forEach((n) => taken.add(n));
  sights.push([row, ...list]);
}

// A few that Wikidata files under another kind of thing, or under a name nobody types (scripts/hand-sights.json).
for (const [key, list] of Object.entries(read('./hand-sights.json'))) {
  const row = rowOf.get(key);
  if (row === undefined) { console.warn('no such city', key); continue; }
  const names = list.split('|').map(norm).filter((n) => !known.has(n) && !taken.has(n));
  names.forEach((n) => taken.add(n));
  if (names.length) sights.unshift([row, ...names]);
}

// ---- codes
const codes = {};
if (process.argv[2]) {
  const text = readFileSync(process.argv[2], 'utf8');
  const lines = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); lines.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  const head = lines.shift(), at = (n) => head.indexOf(n);
  for (const r of lines) {
    const code = r[at('iata_code')];
    if (!/^[A-Z]{3}$/.test(code || '') || r[at('type')] === 'closed' || places.codes[code] !== undefined || codes[code] !== undefined) continue;
    const lat = +r[at('latitude_deg')], lon = +r[at('longitude_deg')];
    const near = rowFor(lat, lon, 150); // a shared link carries only coordinates, so every code lands on a listed place
    if (near >= 0) codes[code] = near;
  }
} else Object.assign(codes, read('../src/data/more.json').codes); // keep the codes when run without the airport list

writeFileSync(new URL('../src/data/more.json', import.meta.url), JSON.stringify({ names, sights, codes }));
console.log(nameCount, 'names for', Object.keys(names).length, 'cities;', sights.length, 'sights;', Object.keys(codes).length, 'more airport codes');
