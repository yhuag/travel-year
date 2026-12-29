// Builds src/data/places.json: every airport code with scheduled flights, and the small
// places and islands those airports serve that cities.json (cities over 30,000) leaves out.
//
//   node scripts/build-places.mjs path/to/airports.csv
//
// airports.csv is OurAirports' public-domain list (ourairports.com/data).
// Output: { extra: [[name, CC, lat, lon, 中文], ...], codes: { IATA: row } } where `row`
// counts through cities.json first and `extra` after it. Run again whenever cities.json changes.
import { readFileSync, writeFileSync } from 'node:fs';
import regions from './regions.mjs';

const cities = JSON.parse(readFileSync(new URL('../src/data/cities.json', import.meta.url)));
const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  const head = rows.shift();
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(r.map((v, i) => [head[i], v])));
}

const km = (aLat, aLon, bLat, bLon) => {
  const r = Math.PI / 180, dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

const all = parseCsv(readFileSync(process.argv[2], 'utf8')).filter((a) => /^[A-Z]{3}$/.test(a.iata_code) && a.type !== 'closed');
const byCode = new Map(all.map((a) => [a.iata_code, a]));
const extra = [];
const codes = {};
const round = (n) => +Number(n).toFixed(2);

// The city in cities.json this airport serves, as a row number, or -1. `named` says the
// airport's own town is that city, rather than a bigger or nearer neighbour.
function cityFor(a) {
  const lat = +a.latitude_deg, lon = +a.longitude_deg, town = norm(a.municipality);
  let named = -1, big = -1, bigPop = 99, near = -1, nearKm = 15;
  for (let i = 0; i < cities.length; i++) {
    const [name, cc, cLat, cLon, pop] = cities[i];
    if (Math.abs(cLat - lat) > 1) continue;
    const d = km(lat, lon, cLat, cLon);
    if (named < 0 && cc === a.iso_country && d < 150 && town && norm(name) === town) named = i;
    if (d < 30 && pop > bigPop) { big = i; bigPop = pop; }
    if (d < nearKm) { near = i; nearKm = d; }
  }
  return { at: named >= 0 ? named : big >= 0 ? big : near, named: named >= 0 };
}
const cityNames = new Set(cities.map((c) => `${norm(c[0])}|${c[1]}`));
function addExtra(name, cc, lat, lon, zh = '') {
  const same = extra.findIndex((e) => e[0] === name && e[1] === cc && km(e[2], e[3], lat, lon) < 60);
  if (same >= 0) return cities.length + same;
  extra.push([name, cc, round(lat), round(lon), zh]);
  return cities.length + extra.length - 1;
}

// Regions first, so their airports carry the name people use ("Santorini", not "Santorini Island").
for (const [name, zh, where] of regions) {
  if (Array.isArray(where)) { addExtra(name, where[2], where[0], where[1], zh); continue; }
  if (where.includes('|')) {
    const city = cities.find((c) => `${c[0]}|${c[1]}` === where);
    if (!city) { console.warn('no such city', where); continue; }
    addExtra(name, city[1], city[2] + 0.01, city[3], zh); // a step aside, so a shared link can tell it from the city
    continue;
  }
  const a = byCode.get(where);
  if (!a) { console.warn('no such airport', where); continue; }
  const { at, named } = cityFor(a);
  if (at >= 0 && norm(cities[at][0]) === norm(name)) { codes[where] = at; continue; }
  const place = at >= 0
    ? addExtra(name, a.iso_country, cities[at][2] + 0.01, cities[at][3], zh)
    : addExtra(name, a.iso_country, a.latitude_deg, a.longitude_deg, zh);
  codes[where] = named ? at : place; // CUZ stays Cusco; MZG, whose town is not in the list, becomes Penghu
}

for (const a of all) {
  if (a.scheduled_service !== 'yes' || codes[a.iata_code] !== undefined) continue;
  const { at } = cityFor(a);
  if (at >= 0) { codes[a.iata_code] = at; continue; }
  const town = a.municipality.replace(/\s*[(/,].*$/, '').trim();
  if (!town || /\d/.test(town) || cityNames.has(`${norm(town)}|${a.iso_country}`)) continue; // no second "Frankfurt am Main"
  codes[a.iata_code] = addExtra(town, a.iso_country, a.latitude_deg, a.longitude_deg);
}

writeFileSync(new URL('../src/data/places.json', import.meta.url), JSON.stringify({ extra, codes }));
console.log(Object.keys(codes).length, 'airport codes,', extra.length, 'extra places');
