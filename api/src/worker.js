// Travel Year's service: who has how many video passes, who invited whom, gift passes from
// supporters, and the distance everyone has flown together.
//
// A browser is known only by a random id it made up itself, so none of this is tamper-proof:
// clearing site data starts over. The rules are there to make sharing worth it, not to be a lock.
//
// The rules
//   - Everyone's first video is free. A pass, once used, keeps video open for 24 hours,
//     so fixing a typo and downloading again costs nothing.
//   - Open the site through a friend's link and make something: you both get one pass.
//     A person can earn at most INVITE_CAP passes this way.
//   - A supporter (a valid license key) downloads without passes and can hand out
//     GIFTS_PER_DAY gift links a day; each gives one pass to whoever opens it first.

const INVITE_CAP = 5;
const GIFTS_PER_DAY = 5;
const HOLD_MAX = 5;                    // most passes anyone can be holding
const PASS_MS = 24 * 60 * 60 * 1000;
const JOIN_MS = 48 * 60 * 60 * 1000;   // a friend's code only counts for a newcomer
const KM_MAX = 500000;                 // a year of flying, generously; keeps one prankster off the board
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS devices (
     id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, created INTEGER NOT NULL,
     free_used INTEGER NOT NULL DEFAULT 0, credits INTEGER NOT NULL DEFAULT 0,
     earned INTEGER NOT NULL DEFAULT 0, pass_until INTEGER NOT NULL DEFAULT 0,
     invited_by TEXT, settled INTEGER NOT NULL DEFAULT 0,
     supporter TEXT, km REAL NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS gifts (
     token TEXT PRIMARY KEY, giver TEXT NOT NULL, day TEXT NOT NULL,
     claimed_by TEXT, created INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS gifts_by_giver ON gifts (giver, day)`,
  // The board's running sum, one row. Adding up every traveller on each visit read the whole
  // table every time, which used up a day's allowance once a few thousand people had come.
  `CREATE TABLE IF NOT EXISTS totals (id INTEGER PRIMARY KEY CHECK (id = 1), km REAL NOT NULL, travellers INTEGER NOT NULL)`,
];
let ready;

const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHABET[b % ALPHABET.length]).join('');
const today = () => new Date().toISOString().slice(0, 10);
async function fingerprint(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Is this license key a paid, unrefunded purchase? Asks Gumroad without counting it as a use.
async function paid(key, env) {
  if (env.DEV === '1' && key === 'PREVIEW') return true;
  try {
    const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      body: new URLSearchParams({ product_id: env.PRODUCT_ID, license_key: key, increment_uses_count: 'false' }),
    });
    const answer = await res.json();
    const bought = answer.purchase || {};
    return Boolean(answer.success) && !bought.refunded && !bought.chargebacked && !bought.disputed;
  } catch {
    return false;
  }
}

async function device(db, id) {
  const found = await db.prepare('SELECT * FROM devices WHERE id = ?').bind(id).first();
  if (found) return found;
  for (let tries = 0; tries < 5; tries++) {
    const made = await db.prepare('INSERT OR IGNORE INTO devices (id, code, created) VALUES (?, ?, ?)')
      .bind(id, random(6), Date.now()).run();
    if (made.meta.changes) break; // otherwise the code was taken (or the id raced in): try again
  }
  return db.prepare('SELECT * FROM devices WHERE id = ?').bind(id).first();
}

async function total(db) {
  let row = await db.prepare('SELECT km, travellers FROM totals WHERE id = 1').first();
  if (!row) { // first run only: count everyone once, then keep the sum up to date in made()
    await db.prepare('INSERT OR IGNORE INTO totals (id, km, travellers) SELECT 1, COALESCE(SUM(km), 0), COUNT(*) FROM devices WHERE km > 0').run();
    row = await db.prepare('SELECT km, travellers FROM totals WHERE id = 1').first();
  }
  return { km: Math.round(row.km), travellers: row.travellers };
}

async function view(db, id, extra = {}) {
  const me = await db.prepare('SELECT * FROM devices WHERE id = ?').bind(id).first();
  let giftsLeft = 0;
  if (me.supporter) {
    const given = await db.prepare('SELECT COUNT(*) AS n FROM gifts WHERE giver = ? AND day = ?').bind(me.supporter, today()).first();
    giftsLeft = Math.max(0, GIFTS_PER_DAY - given.n);
  }
  return {
    code: me.code,
    free: !me.free_used,
    credits: me.credits,
    passUntil: me.pass_until,
    invited: me.earned,
    inviteCap: INVITE_CAP,
    waiting: Boolean(me.invited_by) && !me.settled, // came through a friend's link, has not made anything yet
    supporter: Boolean(me.supporter),
    giftsLeft,
    total: await total(db),
    ...extra,
  };
}

const actions = {
  // Every visit starts here. Takes the friend's code or gift link the visitor arrived with,
  // and the license key if they are a supporter.
  async hello(db, me, body, env) {
    const extra = {};
    const ref = String(body.ref || '').toUpperCase();
    if (/^[A-Z2-9]{6}$/.test(ref) && !me.invited_by && ref !== me.code && Date.now() - me.created < JOIN_MS) {
      const friend = await db.prepare('SELECT id FROM devices WHERE code = ?').bind(ref).first();
      if (friend) {
        await db.prepare('UPDATE devices SET invited_by = ? WHERE id = ? AND invited_by IS NULL').bind(ref, me.id).run();
        extra.joined = true;
      }
    }
    const gift = String(body.gift || '');
    if (/^[A-Z2-9]{12}$/.test(gift)) {
      const mine = me.supporter || '-';
      const took = await db.prepare('UPDATE gifts SET claimed_by = ? WHERE token = ? AND claimed_by IS NULL AND giver != ?')
        .bind(me.id, gift, mine).run();
      if (took.meta.changes) {
        await db.prepare('UPDATE devices SET credits = MIN(credits + 1, ?) WHERE id = ?').bind(HOLD_MAX, me.id).run();
        extra.gifted = true;
      } else {
        extra.giftGone = true;
      }
    }
    const key = String(body.key || '').trim().slice(0, 80);
    if (key) {
      const mark = await fingerprint(key);
      if (mark !== me.supporter && await paid(key, env)) {
        await db.prepare('UPDATE devices SET supporter = ? WHERE id = ?').bind(mark, me.id).run();
      }
    } else if (me.supporter) {
      await db.prepare('UPDATE devices SET supporter = NULL WHERE id = ?').bind(me.id).run();
    }
    return extra;
  },

  // The visitor saved a picture or a video: their distance joins the board, and if a friend
  // sent them, this is the moment both get their pass.
  async made(db, me, body) {
    const km = Math.min(KM_MAX, Math.max(0, Number(body.km) || 0));
    if (km > 0 && km !== me.km) {
      await total(db); // makes sure the running sum exists before it is changed
      await db.batch([
        db.prepare('UPDATE devices SET km = ? WHERE id = ?').bind(km, me.id),
        db.prepare('UPDATE totals SET km = km + ?, travellers = travellers + ? WHERE id = 1').bind(km - me.km, me.km > 0 ? 0 : 1),
      ]);
    }
    if (!me.invited_by || me.settled || km <= 0) return {};
    const first = await db.prepare('UPDATE devices SET settled = 1, credits = MIN(credits + 1, ?) WHERE id = ? AND settled = 0')
      .bind(HOLD_MAX, me.id).run();
    if (!first.meta.changes) return {};
    await db.prepare('UPDATE devices SET earned = earned + 1, credits = MIN(credits + 1, ?) WHERE code = ? AND earned < ?')
      .bind(HOLD_MAX, me.invited_by, INVITE_CAP).run();
    return { thanked: true };
  },

  // May this visitor record a video now? Spends the free one, then a pass, when needed.
  async video(db, me) {
    const now = Date.now();
    if (me.supporter || me.pass_until > now) return { ok: true };
    const until = now + PASS_MS;
    const free = await db.prepare('UPDATE devices SET free_used = 1, pass_until = ? WHERE id = ? AND free_used = 0').bind(until, me.id).run();
    if (free.meta.changes) return { ok: true };
    const spent = await db.prepare('UPDATE devices SET credits = credits - 1, pass_until = ? WHERE id = ? AND credits > 0').bind(until, me.id).run();
    return { ok: Boolean(spent.meta.changes) };
  },

  // A supporter makes a gift link.
  async gift(db, me) {
    if (!me.supporter) return { token: null };
    const day = today();
    const token = random(12);
    const made = await db.prepare(
      `INSERT INTO gifts (token, giver, day, created)
       SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM gifts WHERE giver = ? AND day = ?) < ?`,
    ).bind(token, me.supporter, day, Date.now(), me.supporter, day, GIFTS_PER_DAY).run();
    return { token: made.meta.changes ? token : null };
  },
};

function headers(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = String(env.ORIGINS || '').split(',').map((s) => s.trim());
  const local = env.DEV === '1' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
  const h = { 'Content-Type': 'application/json', Vary: 'Origin' };
  if (allowed.includes(origin) || local) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, GET, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}

export default {
  async fetch(req, env) {
    const h = headers(req, env);
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const db = env.DB;
    ready ||= db.batch(SCHEMA.map((sql) => db.prepare(sql)));
    try {
      await ready;
      const name = new URL(req.url).pathname.replace(/^\/+|\/+$/g, '');
      if (req.method === 'GET' && name === 'total') return reply({ total: await total(db) });
      if (req.method !== 'POST' || !Object.hasOwn(actions, name)) return reply({ error: 'not found' }, 404);
      const body = await req.json().catch(() => ({}));
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: 'bad id' }, 400);
      const me = await device(db, id);
      const extra = await actions[name](db, me, body, env);
      return reply(await view(db, id, extra));
    } catch (err) {
      ready = null;
      return reply({ error: 'failed' }, 500);
    }
  },
};
