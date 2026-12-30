// Builds a Travel Year link that opens with a trip already in it.
//   node scripts/trip-link.mjs <tag> <zh|en> <year> "台北, 東京, Lisbon, Porto~, ..."
// A trailing ~ on a city means it is reached overland. Cities that are not found are listed.
import { register } from 'node:module';

// Node needs telling that the city data files are JSON.
register(`data:text/javascript,${encodeURIComponent(`
  import { readFile } from 'node:fs/promises';
  import { fileURLToPath } from 'node:url';
  export async function load(url, context, next) {
    if (url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: 'export default ' + await readFile(fileURLToPath(url), 'utf8') };
    return next(url, context);
  }`)}`);
const { searchCities } = await import('../src/cities.js');

const [tag, lang, year, list = ''] = process.argv.slice(2);
if (!/^[a-z]\d{1,2}$/.test(tag || '') || !list) { console.error('usage: trip-link.mjs <tag like g4> <zh|en> <year> "city, city~, ..."'); process.exit(1); }
const found = [], missing = [];
for (const raw of list.split(/[,，、]/).map((s) => s.trim()).filter(Boolean)) {
  const ground = raw.endsWith('~');
  const city = searchCities(ground ? raw.slice(0, -1) : raw, 1)[0];
  if (city) found.push(`${city.lat.toFixed(3)},${city.lon.toFixed(3)}${ground ? 'g' : ''}`); else missing.push(raw);
}
const q = new URLSearchParams({ trip: found.join(';'), year, f: 'tall', t: 'day', c: 'blue' });
console.log(`https://yhuag.github.io/travel-year/${lang === 'en' ? 'en/' : ''}?s=${tag}#${q}`);
console.log(`${found.length} cities${missing.length ? `, not found: ${missing.join(', ')}` : ''}`);
