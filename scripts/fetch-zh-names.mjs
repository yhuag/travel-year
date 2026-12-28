// Fetches Chinese city names from Wikidata (matched by GeoNames id) and saves them to
// scripts/zh-names.json as { geonamesId: "中文名" }. Run once; build-cities.mjs reads the file.
import cities from 'all-the-cities';
import * as OpenCC from 'opencc-js';
import { writeFileSync } from 'node:fs';

const MIN_POP = 30000;
const ids = cities
  .filter((c) => c.featureCode !== 'PPLX' && (c.population >= MIN_POP || c.featureCode === 'PPLC'))
  .map((c) => c.cityId);
const toTraditional = OpenCC.Converter({ from: 'cn', to: 'twp' });
const ORDER = ['zh-tw', 'zh-hant', 'zh-hk', 'zh-mo', 'zh', 'zh-hans', 'zh-cn', 'zh-sg'];
const out = {};
const rank = {};

const BATCH = 350;
for (let i = 0; i < ids.length; i += BATCH) {
  const values = ids.slice(i, i + BATCH).map((id) => `"${id}"`).join(' ');
  const query = `SELECT ?gn ?l WHERE { VALUES ?gn { ${values} } ?c wdt:P1566 ?gn; rdfs:label ?l.
    FILTER(lang(?l) IN (${ORDER.map((l) => `"${l}"`).join(',')})) }`;
  let json;
  for (let attempt = 0; attempt < 4 && !json; attempt++) {
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/sparql-results+json',
        'user-agent': 'city-name-builder/0.1 (build script)',
      },
      body: 'query=' + encodeURIComponent(query),
    });
    if (res.ok) json = await res.json();
    else await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
  if (!json) { console.error('batch failed at', i); continue; }
  for (const b of json.results.bindings) {
    const id = b.gn.value, lang = b.l['xml:lang'], r = ORDER.indexOf(lang);
    if (rank[id] !== undefined && rank[id] <= r) continue;
    rank[id] = r;
    out[id] = r >= 4 ? toTraditional(b.l.value) : b.l.value;
  }
  process.stdout.write(`\r${Math.min(i + BATCH, ids.length)}/${ids.length}  names: ${Object.keys(out).length}`);
  await new Promise((r) => setTimeout(r, 300));
}
writeFileSync(new URL('./zh-names.json', import.meta.url), JSON.stringify(out));
console.log('\nsaved', Object.keys(out).length);
