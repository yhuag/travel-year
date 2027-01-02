// Turns a list of cities into a link that opens Travel Year with that trip already drawn, as the visitor's own.
//   node scripts/make-link.mjs "台北、東京、巴黎、台北" [--tag h2] [--en] [--name 小明] [--short]
// --short adds the trip to public/made.json under a new three-character code and prints the short link too;
// the short link works once the site has been deployed with that file.
// Prints each city it matched (so a wrong match is seen before the link is used) and the link.
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const en = args.includes('--en') && Boolean(args.splice(args.indexOf('--en'), 1));
const tag = opt('--tag'), name = opt('--name');
const short = args.includes('--short') && Boolean(args.splice(args.indexOf('--short'), 1));
const list = (args[0] || '').split(/[、,，>→\n]+/).map((s) => s.trim()).filter(Boolean);
if (!list.length) { console.error('Give the cities in order, separated by 、 or commas.'); process.exit(1); }
if (tag && !/^[a-z]\d{1,2}$/.test(tag)) { console.error('A tag is one lowercase letter and one or two digits.'); process.exit(1); }

mkdirSync('node_modules/.cache', { recursive: true });
const out = 'node_modules/.cache/cities-for-links.mjs';
await build({ entryPoints: ['src/cities.js'], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent', loader: { '.json': 'json' } });
const { searchCities, loadMore, setWideSearch } = await import(pathToFileURL(out).href);
setWideSearch(true); await loadMore(); // the smaller places, islands and Japanese and Korean names too

const num = (n) => String(Number(n.toFixed(2)));
const stops = [], missed = [];
for (const q of list) {
  const c = searchCities(q, 1)[0];
  if (!c) { missed.push(q); continue; }
  stops.push(c);
  console.log(`${q} → ${c.zh || c.name} (${c.name}, ${c.cc})`);
}
if (missed.length) console.log(`NOT FOUND: ${missed.join(', ')}`);
const q = new URLSearchParams();
if (tag) q.set('s', tag);
if (name) q.set('name', name);
const go = stops.map((s) => `${num(s.lat)}_${num(s.lon)}`).join('~');
console.log(`https://yhuag.github.io/travel-year/${en ? 'en/' : ''}?go=${go}${q.size ? `&${q}` : ''}`);
if (short) {
  const file = 'public/made.json', list = JSON.parse(readFileSync(file, 'utf8'));
  let code = Object.keys(list).find((k) => list[k] === go); // the same trip keeps its code
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that read alike
  while (!code || (list[code] && list[code] !== go)) code = Array.from({ length: 3 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  list[code] = go;
  writeFileSync(file, `${JSON.stringify(list, null, 1)}\n`);
  const link = `https://yhuag.github.io/travel-year/${en ? 'en/' : ''}?t=${code}${q.size ? `&${q}` : ''}`;
  console.log(`${link}  (${link.length} characters; live after the next deploy)`);
}
