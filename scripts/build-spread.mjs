// Rewrites src/data/spread.js from the database: every traveller's distance, shortest first.
// Anonymous totals only, no ids. Run with `npm run spread` before a release.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'travel-year', '--remote', '--config', 'api/wrangler.toml', '--json',
  '--command', 'SELECT MIN(CAST(km AS INTEGER), 500000) AS km FROM devices WHERE km > 0 ORDER BY km'], { encoding: 'utf8', maxBuffer: 1 << 26 });
const rows = JSON.parse(out.slice(out.indexOf('[')))[0].results.map((r) => r.km).filter((v) => Number.isFinite(v) && v > 0);
if (rows.length < 1000) throw new Error(`only ${rows.length} distances came back; spread.js is left as it was`);
const day = new Date().toISOString().slice(0, 10);
writeFileSync(new URL('../src/data/spread.js', import.meta.url),
  `// Every Travel Year traveller's distance in km, shortest first: anonymous totals, a snapshot taken on ${day}.\n` +
  `const ALL = [${rows.join(',')}];\n` +
  '// Where a distance stands among them: 1 is the farthest, and nobody ranks below the last place.\n' +
  'export const rankAmong = (km) => ({ rank: Math.min(ALL.filter((v) => v > km).length + 1, ALL.length), of: ALL.length });\n');
console.log(`${rows.length} distances written`);
