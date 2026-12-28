// Builds src/data/cities.json from the all-the-cities package.
// Row format: [name, countryCode, lat, lon, populationInThousands, 中文名 or ''], largest first.
// Chinese names come from scripts/zh-names.json (see fetch-zh-names.mjs).
import cities from 'all-the-cities';
import { writeFileSync, readFileSync } from 'node:fs';

const zhNames = JSON.parse(readFileSync(new URL('./zh-names.json', import.meta.url)));
function zh(id) {
  let name = (zhNames[id] || '').replace(/[ _]*[（(].*$/, '').replace(/臺/g, '台');
  if (/[A-Za-z]/.test(name)) return '';
  if (name.length > 2) name = name.replace(/(市|都)$/, ''); // 大阪市 -> 大阪, 東京都 -> 東京
  return name;
}

const MIN_POP = 30000;
const best = new Map();
for (const c of cities) {
  if (c.featureCode === 'PPLX') continue; // city districts
  if (c.population < MIN_POP && c.featureCode !== 'PPLC') continue;
  const key = c.name + '|' + c.country;
  const prev = best.get(key);
  if (!prev || prev.population < c.population) best.set(key, c);
}
const rows = [...best.values()]
  .sort((a, b) => b.population - a.population)
  .map((c) => [
    c.name,
    c.country,
    +c.loc.coordinates[1].toFixed(2),
    +c.loc.coordinates[0].toFixed(2),
    Math.round(c.population / 1000),
    zh(c.cityId),
  ]);
writeFileSync(new URL('../src/data/cities.json', import.meta.url), JSON.stringify(rows));
console.log(rows.length, 'cities');
