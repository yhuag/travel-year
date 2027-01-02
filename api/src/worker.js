// Travel Year's service: who has how many video passes, who invited whom, gift passes from
// supporters, and the distance everyone has flown together.
//
// A browser is known only by a random id it made up itself, so none of this is tamper-proof:
// clearing site data starts over. The rules are there to make sharing worth it, not to be a lock.
//
// Most visitors look and leave, so nothing is stored about a browser until it does something
// that has to be remembered: saves a picture, records a video, arrives through a friend's
// link or a gift, or unlocks as a supporter. Its invite code is made up by the browser too,
// so a link can carry it before any of that has happened.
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
  `CREATE INDEX IF NOT EXISTS devices_by_inviter ON devices (invited_by) WHERE invited_by IS NOT NULL`,
  // How many browsers reached each step of making a picture, per day. No ids, no trip contents.
  `CREATE TABLE IF NOT EXISTS steps (day TEXT NOT NULL, step TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, step)) WITHOUT ROWID`,
  // One-line answers to "what was missing?", sent by choice and without an id.
  `CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT NOT NULL, lang TEXT NOT NULL, text TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS notes_by_day ON notes (day)`,
];
// The question about a subscription: shown, written in, none, and each of the twenty ideas shown (s) or picked (p).
const WANTED = /^want_(shown|own|none|[sp]_(0[1-9]|1\d|20))$/;
const STEPS = new Set(['auto', 'own', 'visit', 'zh', 'en', 'phone', 'desktop', 'city1', 'city3', 'play', 'watched', 'image', 'video',
  'share', 'search_miss', 'club_open', 'pay_open', 'pay_go', 'spread_shown', 'spread_copy', 'via_link', 'via_bare', 'near_shown', 'near_pick', 'fresh', 'fresh_city1', 'unlocked', 'asked', 'like', 'meh', 'video_again', 'video_blocked', 'fresh_5s', 'fresh_watched', 'fresh_touch', 'fresh_search', 'share_text',
  'inapp', 'fresh_app', 'fresh_app_city1', 'tap_video', 'tap_image', 'guest_shown', 'guest_own', 'guest_keep', 'after_shown', 'after_video', 'after_image', 'first_go', 'ab_a', 'ab_b', 'ab_a_city1', 'ab_b_city1', 'ph_on', 'ph_off', 'ph_on_city1', 'ph_off_city1', 'photo_tap', 'photo_files', 'photo_ok', 'photo_none', 'photo_nocity', 'sd_a', 'sd_b', 'sd_a_city1', 'sd_b_city1', 'sd_shown', 'seed_not', 'miss_flight', 'miss_code', 'miss_num', 'miss_long', 'miss_kana', 'miss_ko', 'miss_zh2', 'miss_zh', 'miss_latin4', 'miss_latin', 'miss_other', 'gs_a', 'gs_b', 'gs_a_own', 'gs_b_own', 'gs_a_keep', 'gs_b_keep', 'gs_a_route', 'gs_b_route', 'guest_go', 'sr_a', 'sr_b', 'sr_a_miss', 'sr_b_miss', 'sr_a_add', 'sr_b_add', 'ld_1', 'ld_2', 'ld_4', 'ld_8', 'ld_x', 'fps_hi', 'fps_mid', 'fps_lo', 'fps_x',
  'spread_send', 'ln_a_shown', 'ln_b_shown', 'ln_a_copy', 'ln_b_copy', 'ln_b_send',
  'sn_a_watched', 'sn_a_save', 'sn_a_share', 'sn_a_video', 'sn_a_rec_hi', 'sn_a_rec_mid', 'sn_a_rec_lo', 'sn_b_watched', 'sn_b_save', 'sn_b_share', 'sn_b_video', 'sn_b_rec_hi', 'sn_b_rec_mid', 'sn_b_rec_lo', 'sn_b_on', 'sn_b_off',
  'sn_test0_rec_hi', 'sn_test0_rec_mid', 'sn_test0_rec_lo', 'sn_test1_rec_hi', 'sn_test1_rec_mid', 'sn_test1_rec_lo',
  'th_a_shown', 'th_b_shown', 'th_a_copy', 'th_b_copy', 'th_b_send',
  'fresh_zh', 'fresh_en', 'fresh_city1_zh', 'fresh_city1_en', 'city3_zh', 'city3_en', 'watched_zh', 'watched_en', 'image_zh', 'image_en', 'video_zh', 'video_en', 'share_zh', 'share_en', 'via_link_zh', 'via_link_en',
  'save_stops_5', 'save_stops_10', 'save_stops_more', 'watched_stops_5', 'watched_stops_10', 'watched_stops_more',
  'hk_a', 'hk_b', 'hk_a_city1', 'hk_b_city1',
  'lt_a', 'lt_b', 'lt_a_fresh', 'lt_b_fresh', 'lt_a_city1', 'lt_b_city1', 'lt_a_hi', 'lt_a_mid', 'lt_a_lo', 'lt_a_x', 'lt_b_hi', 'lt_b_mid', 'lt_b_lo', 'lt_b_x',
  'wr_a_watched', 'wr_b_watched', 'wr_a_save', 'wr_b_save', 'wr_a_share', 'wr_b_share',
  'wr_a_hi_watched', 'wr_a_hi_save', 'wr_a_hi_share', 'wr_a_lo_watched', 'wr_a_lo_save', 'wr_a_lo_share', 'wr_b_hi_watched', 'wr_b_hi_save', 'wr_b_hi_share', 'wr_b_lo_watched', 'wr_b_lo_save', 'wr_b_lo_share']);
const SOURCE = /^(from_(threads|ig|fb|line|web|none|gpt|gemini|pplx|claude|copilot|grok)|s_[a-z]\d{1,2})(_city1|_city3|_watched|_save)?$/; // where new visitors came from
const NOTES_PER_DAY = 300;
const NOTE_MAX = 200;
const CODE = /^[A-Z2-9]{6}$/;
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

// Step counts are added up in memory and written every few minutes, so a busy day costs a few
// thousand writes however many people come, rather than several per visitor. Counts still waiting when this instance is
// retired are lost, so the numbers run slightly low; they are for proportions, not accounting.
const FLUSH_MS = 5 * 60 * 1000;
const FLUSH_AT = 2000;
let tally = new Map();
let waiting = 0;
let since = Date.now();
const PROFILE = /^bl_[a-z]{2,3}(-[a-z]{2,4})?$/; // the browser's language, e.g. bl_zh-tw
const BY_CC = new Set(['fresh', 'fresh_5s', 'fresh_city1', 'video', 'image']);
function count(steps, cf) {
  if (!Array.isArray(steps)) return;
  const day = today();
  steps = steps.slice(0, 20);
  // Which country the day's visitors connect from: a count per country, nothing about any one visitor.
  const cc = cf && /^[A-Z]{2}$/.test(cf.country || '') ? cf.country : '';
  if (cc && steps.includes('visit')) steps.push(`cc_${cc}`);
  // The newcomer funnel per country too (arrived, stayed five seconds, first city, a picture or video saved): counts only.
  if (cc) for (const s of steps.filter((x) => BY_CC.has(x))) steps.push(`${s}_cc_${cc}`);
  for (const step of steps) {
    if (!STEPS.has(step) && !WANTED.test(step) && !SOURCE.test(step) && !PROFILE.test(step) && !/^(fl|vw)_[ab](_(hi|lo))?_(watched|save|share)$/.test(step) && !/^rv_[ab](_(own|keep|route|save|share))?$/.test(step) && !/^((fresh|fresh_5s|fresh_city1|video|image)_)?cc_[A-Z]{2}$/.test(step)) continue;
    const key = `${day}|${step}`;
    tally.set(key, (tally.get(key) || 0) + 1);
    waiting++;
  }
}
function flush(db, ctx) {
  if (!waiting || (waiting < FLUSH_AT && Date.now() - since < FLUSH_MS)) return;
  const batch = tally;
  tally = new Map(); waiting = 0; since = Date.now();
  const write = db.batch([...batch].map(([key, n]) => {
    const [day, step] = key.split('|');
    return db.prepare('INSERT INTO steps (day, step, n) VALUES (?, ?, ?) ON CONFLICT (day, step) DO UPDATE SET n = n + excluded.n').bind(day, step, n);
  })).catch(() => {});
  if (ctx) ctx.waitUntil(write);
  return write;
}

const find = (db, id) => db.prepare('SELECT * FROM devices WHERE id = ?').bind(id).first();

// How many friends this code has brought in who went on to make something.
async function brought(db, code) {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM devices WHERE invited_by = ? AND settled = 1').bind(code).first();
  return row.n;
}

// Starts remembering a browser, under the invite code it chose unless someone has it already.
// Friends its links brought in before this moment are credited now.
async function remember(db, id, wanted) {
  let code = CODE.test(wanted) ? wanted : random(6);
  for (let tries = 0; tries < 5; tries++) {
    const made = await db.prepare('INSERT OR IGNORE INTO devices (id, code, created) VALUES (?, ?, ?)')
      .bind(id, code, Date.now()).run();
    if (made.meta.changes) break; // otherwise the code was taken (or the id raced in): try another
    code = random(6);
  }
  const me = await find(db, id);
  const friends = me.earned ? 0 : Math.min(INVITE_CAP, await brought(db, me.code));
  if (!friends) return me;
  await db.prepare('UPDATE devices SET earned = ?, credits = MIN(credits + ?, ?) WHERE id = ? AND earned = 0')
    .bind(friends, friends, HOLD_MAX, id).run();
  return find(db, id);
}

async function total(db) {
  let row = await db.prepare('SELECT km, travellers FROM totals WHERE id = 1').first();
  if (!row) { // first run only: count everyone once, then keep the sum up to date in made()
    await db.prepare('INSERT OR IGNORE INTO totals (id, km, travellers) SELECT 1, COALESCE(SUM(km), 0), COUNT(*) FROM devices WHERE km > 0').run();
    row = await db.prepare('SELECT km, travellers FROM totals WHERE id = 1').first();
  }
  return { km: Math.round(row.km), travellers: row.travellers };
}

// What the browser is told after every call. `me` is null for a browser nothing is stored about.
async function view(db, me, extra = {}) {
  let giftsLeft = 0;
  if (me && me.supporter) {
    const given = await db.prepare('SELECT COUNT(*) AS n FROM gifts WHERE giver = ? AND day = ?').bind(me.supporter, today()).first();
    giftsLeft = Math.max(0, GIFTS_PER_DAY - given.n);
  }
  return {
    code: me ? me.code : null,
    free: !me || !me.free_used,
    credits: me ? me.credits : 0,
    passUntil: me ? me.pass_until : 0,
    invited: me ? me.earned : 0,
    inviteCap: INVITE_CAP,
    waiting: Boolean(me && me.invited_by) && !me.settled, // came through a friend's link, has not made anything yet
    supporter: Boolean(me && me.supporter),
    giftsLeft,
    total: await total(db),
    ...extra,
  };
}

// Each action gets `c`: the database, the request body, `c.me` (the stored row, or null) and
// `c.need()`, which starts remembering this browser if it was not already and returns the row.
const actions = {
  // Every visit starts here. Takes the friend's code or gift link the visitor arrived with,
  // and the license key if they are a supporter.
  async hello(c) {
    const { db, body, env } = c;
    const extra = {};
    const ref = String(body.ref || '').toUpperCase();
    const own = c.me ? c.me.code : c.wanted;
    const fresh = !c.me || (!c.me.invited_by && Date.now() - c.me.created < JOIN_MS);
    if (CODE.test(ref) && fresh && ref !== own) {
      const me = await c.need();
      await db.prepare('UPDATE devices SET invited_by = ? WHERE id = ? AND invited_by IS NULL').bind(ref, me.id).run();
      extra.joined = true;
    }
    const gift = String(body.gift || '');
    if (/^[A-Z2-9]{12}$/.test(gift)) {
      const mine = (c.me && c.me.supporter) || '-';
      const took = await db.prepare('UPDATE gifts SET claimed_by = ? WHERE token = ? AND claimed_by IS NULL AND giver != ?')
        .bind(c.id, gift, mine).run();
      if (took.meta.changes) {
        const me = await c.need();
        await db.prepare('UPDATE devices SET credits = MIN(credits + 1, ?) WHERE id = ?').bind(HOLD_MAX, me.id).run();
        extra.gifted = true;
      } else {
        extra.giftGone = true;
      }
    }
    const key = String(body.key || '').trim().slice(0, 80);
    if (key) {
      const mark = await fingerprint(key);
      if (mark !== (c.me && c.me.supporter) && await paid(key, env)) {
        const me = await c.need();
        await db.prepare('UPDATE devices SET supporter = ? WHERE id = ?').bind(mark, me.id).run();
      }
    } else if (c.me && c.me.supporter) {
      await db.prepare('UPDATE devices SET supporter = NULL WHERE id = ?').bind(c.me.id).run();
    }
    // Someone whose link has already brought a friend in gets their pass without having to save first.
    if (!c.me && CODE.test(c.wanted) && await brought(db, c.wanted)) await c.need();
    return extra;
  },

  // The visitor saved a picture or a video: their distance joins the board, and if a friend
  // sent them, this is the moment both get their pass.
  async made(c) {
    const { db, body } = c;
    const km = Math.min(KM_MAX, Math.max(0, Number(body.km) || 0));
    if (km <= 0) return {};
    const me = await c.need();
    if (km !== me.km) {
      await total(db); // makes sure the running sum exists before it is changed
      await db.batch([
        db.prepare('UPDATE devices SET km = ? WHERE id = ?').bind(km, me.id),
        db.prepare('UPDATE totals SET km = km + ?, travellers = travellers + ? WHERE id = 1').bind(km - me.km, me.km > 0 ? 0 : 1),
      ]);
    }
    if (!me.invited_by || me.settled) return {};
    const first = await db.prepare('UPDATE devices SET settled = 1, credits = MIN(credits + 1, ?) WHERE id = ? AND settled = 0')
      .bind(HOLD_MAX, me.id).run();
    if (!first.meta.changes) return {};
    // A friend nothing is stored about yet is credited when they are first remembered.
    await db.prepare('UPDATE devices SET earned = earned + 1, credits = MIN(credits + 1, ?) WHERE code = ? AND earned < ?')
      .bind(HOLD_MAX, me.invited_by, INVITE_CAP).run();
    return { thanked: true };
  },

  // May this visitor record a video now? Spends the free one, then a pass, when needed.
  async video(c) {
    const { db } = c;
    const now = Date.now();
    if (c.me && (c.me.supporter || c.me.pass_until > now)) return { ok: true };
    const me = await c.need();
    const until = now + PASS_MS;
    const free = await db.prepare('UPDATE devices SET free_used = 1, pass_until = ? WHERE id = ? AND free_used = 0').bind(until, me.id).run();
    if (free.meta.changes) return { ok: true };
    const spent = await db.prepare('UPDATE devices SET credits = credits - 1, pass_until = ? WHERE id = ? AND credits > 0').bind(until, me.id).run();
    return { ok: Boolean(spent.meta.changes) };
  },

  // A supporter makes a gift link.
  async gift(c) {
    const { db, me } = c;
    if (!me || !me.supporter) return { token: null };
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
  async fetch(req, env, ctx) {
    const h = headers(req, env);
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: h });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const db = env.DB;
    ready ||= db.batch(SCHEMA.map((sql) => db.prepare(sql)));
    try {
      await ready;
      const name = new URL(req.url).pathname.replace(/^\/+|\/+$/g, '');
      if (req.method === 'GET' && name === 'total') return reply({ total: await total(db) });
      if (req.method !== 'POST') return reply({ error: 'not found' }, 404);
      const body = await req.json().catch(() => ({}));
      count(Array.isArray(body.steps) ? body.steps.filter((s) => !/(^|_)cc_/.test(s)) : [], req.cf); // the country comes from the connection, never from the page
      flush(db, ctx);
      if (name === 'step') {
        if (env.DEV === '1' && body.flush) { since = 0; await flush(db); }
        return reply({ ok: true });
      }
      if (name === 'note') {
        const text = String(body.text || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, NOTE_MAX);
        const day = today();
        if (text) {
          await db.prepare('INSERT INTO notes (day, lang, text) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM notes WHERE day = ?) < ?')
            .bind(day, body.lang === 'en' ? 'en' : 'zh', text, day, NOTES_PER_DAY).run();
        }
        return reply({ ok: true });
      }
      if (!Object.hasOwn(actions, name)) return reply({ error: 'not found' }, 404);
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/.test(id)) return reply({ error: 'bad id' }, 400);
      const c = { db, env, body, id, wanted: String(body.code || '').toUpperCase(), me: await find(db, id) };
      c.need = async () => (c.me ||= await remember(db, id, c.wanted));
      const extra = await actions[name](c);
      if (name === 'hello') {
        // Roughly where the visit comes from, so the site can offer the nearest city first.
        // Used for this answer only: never stored, never logged.
        const lat = Number(req.cf && req.cf.latitude), lon = Number(req.cf && req.cf.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lon)) extra.near = [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10];
      }
      return reply(await view(db, c.me && await find(db, id), extra));
    } catch (err) {
      ready = null;
      return reply({ error: 'failed' }, 500);
    }
  },
};
