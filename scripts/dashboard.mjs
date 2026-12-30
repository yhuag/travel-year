// Pulls the numbers for the metrics page out of the live database and writes them as two small
// CSV files in notes/dashboard/ (kept out of git). Reads only; four cheap queries.
//   npm run dashboard -- [--revenue 12.5 --sales 3 --views 40]   (Gumroad figures, typed in by hand)
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const dir = new URL('../notes/dashboard/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
const wr = (args) => execFileSync('npx', ['wrangler', 'd1', ...args, '--config', 'api/wrangler.toml'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const sql = (q) => { const t = wr(['execute', 'travel-year', '--remote', '--json', '--command', q]); return JSON.parse(t.slice(t.indexOf('[')))[0].results; };

// Gumroad has no connection here: its figures are read off its dashboard and remembered between runs.
const manualFile = dir + 'manual.json';
const manual = existsSync(manualFile) ? JSON.parse(readFileSync(manualFile, 'utf8')) : { revenue: 0, sales: 0, views: 0 };
const arg = (k) => { const i = process.argv.indexOf('--' + k); return i > 0 ? Number(process.argv[i + 1]) : undefined; };
for (const k of ['revenue', 'sales', 'views']) if (arg(k) !== undefined) manual[k] = arg(k);
writeFileSync(manualFile, JSON.stringify(manual));

const steps = sql('SELECT day, step, n FROM steps ORDER BY day, step');
const d = sql('SELECT COUNT(*) AS devices, SUM(km > 0) AS savers, SUM(free_used) AS free_used, COUNT(supporter) AS supporters, COUNT(invited_by) AS invited, SUM(settled) AS settled FROM devices')[0];
const t = sql('SELECT ROUND(km) AS km, travellers FROM totals')[0] || { km: 0, travellers: 0 };
const info = wr(['info', 'travel-year']);
const usage = (k) => Number((new RegExp(k + '\\s*│\\s*([\\d,]+)').exec(info) || [0, '0'])[1].replace(/,/g, ''));

writeFileSync(dir + 'steps.csv', 'day,step,n\n' + steps.map((r) => `${r.day},${r.step},${r.n}`).join('\n') + '\n');
const snap = {
  as_of: new Date().toISOString(), devices: d.devices, savers: d.savers, free_used: d.free_used, supporters: d.supporters,
  invited: d.invited, settled: d.settled, total_km: t.km, travellers: t.travellers,
  gumroad_revenue_usd: manual.revenue, gumroad_sales: manual.sales, gumroad_views: manual.views,
  rows_read_24h: usage('rows_read_24h'), rows_written_24h: usage('rows_written_24h'),
};
writeFileSync(dir + 'snapshot.csv', 'metric,value\n' + Object.entries(snap).map(([k, v]) => `${k},${v}`).join('\n') + '\n');
console.log(`${steps.length} step rows, ${new Set(steps.map((r) => r.day)).size} days; snapshot at ${snap.as_of}`);
console.log(dir);
