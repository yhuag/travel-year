// Fetches Japanese and Korean city names (and the kana reading of Japanese cities) from Wikidata, matched by
// GeoNames id, and saves them to scripts/more-names.json as { "Name|CC": [日本語, かな, 한국어] }.
// Covers cities over 100,000 people, and every listed city in Japan and Korea. Run once.
import cities from 'all-the-cities';
import { writeFileSync } from 'node:fs';

const best = new Map();
for (const c of cities) {
  if (c.featureCode === 'PPLX') continue;
  if (c.population < 30000 && c.featureCode !== 'PPLC') continue;
  const key = c.name + '|' + c.country, prev = best.get(key);
  if (!prev || prev.population < c.population) best.set(key, c);
}
const wanted = [...best.entries()].filter(([, c]) => c.population >= 100000 || c.featureCode === 'PPLC' || ['JP', 'KR', 'TW'].includes(c.country));
const keyOf = new Map(wanted.map(([key, c]) => [String(c.cityId), key]));
const ids = [...keyOf.keys()], out = {};
const post = async (query) => {
  for (let a = 0; a < 4; a++) {
    const res = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/sparql-results+json', 'user-agent': 'city-name-builder/0.1 (build script)' }, body: 'query=' + encodeURIComponent(query) });
    if (res.ok) return res.json();
    await new Promise((r) => setTimeout(r, 3000 * (a + 1)));
  }
};
for (let i = 0; i < ids.length; i += 350) {
  const values = ids.slice(i, i + 350).map((id) => `"${id}"`).join(' ');
  const json = await post(`SELECT ?gn ?l ?kana WHERE { VALUES ?gn { ${values} } ?c wdt:P1566 ?gn.
    { ?c rdfs:label ?l. FILTER(lang(?l) IN ("ja","ko")) } UNION { ?c wdt:P1814 ?kana } }`);
  if (!json) { console.error('batch failed at', i); continue; }
  for (const b of json.results.bindings) {
    const row = (out[keyOf.get(b.gn.value)] ||= ['', '', '']);
    if (b.kana) row[1] ||= b.kana.value;
    else row[b.l['xml:lang'] === 'ja' ? 0 : 2] ||= b.l.value;
  }
  process.stdout.write(`\r${Math.min(i + 350, ids.length)}/${ids.length}`);
  await new Promise((r) => setTimeout(r, 300));
}
writeFileSync(new URL('./more-names.json', import.meta.url), JSON.stringify(out));
console.log('\nsaved', Object.keys(out).length);
