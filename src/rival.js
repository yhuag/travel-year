// The friend whose link brought this visitor: their name and totals, kept in this browser only, so the visitor's
// own trip can be measured against it and sent back. The rule for every line here: it names what the visitor has
// more of, never what they have less of. Someone ahead in nothing gets no comparison at the end, only a goal on the way.
const KEY = 'travel-year:rival';
const nf = new Intl.NumberFormat('en-US');

export function rememberRival(name, { km, countries, cities }) {
  if (!(km > 0)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ name: String(name || '').slice(0, 40), km: Math.round(km), countries, cities })); } catch { /* private mode */ }
}
export function rival() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    return r && r.km > 0 ? r : null;
  } catch { return null; }
}
const who = (r, lang) => r.name || (lang === 'zh' ? '朋友' : 'your friend');
// What the visitor has more of: distance first, then countries, then cities.
function lead(r, s) {
  if (Math.round(s.km) > r.km) return ['km', Math.round(s.km) - r.km];
  if (s.countries > r.countries) return ['countries', s.countries - r.countries];
  if (s.cities > r.cities) return ['cities', s.cities - r.cities];
  return null;
}
function boast([kind, d], n, lang, you) {
  const x = nf.format(d);
  if (lang === 'zh') return kind === 'km' ? `${you ? '你' : ''}超過${n} ${x} 公里` : `${you ? '你' : ''}比${n}多去 ${x} 個${kind === 'countries' ? '國家' : '城市'}`;
  return kind === 'km' ? `${x} km ahead of ${n}` : `${x} more ${kind === 'countries' ? (d === 1 ? 'country' : 'countries') : (d === 1 ? 'city' : 'cities')} than ${n}`;
}

// The heading while the visitor builds their own trip.
export function chaseLines(r, s, lang) {
  const n = who(r, lang), ahead = lead(r, s);
  if (ahead) return [boast(ahead, n, lang, true), lang === 'zh' ? '下載後傳回去給他看。' : 'Save it and send it back.'];
  const d = nf.format(Math.max(1, r.km - Math.round(s.km)));
  return lang === 'zh' ? [`再 ${d} 公里就超過${n}`, '再加幾個城市。'] : [`${d} km to pass ${n}`, 'Add a few more cities.'];
}
// The card after a save: the question and the line under it. Nothing unless the visitor is ahead in something.
export function sendBackLines(r, s, lang) {
  const n = who(r, lang), ahead = lead(r, s);
  if (!ahead) return null;
  return lang === 'zh' ? [`傳回去給${n}看`, `${boast(ahead, n, lang, true)}。`] : [`Send it back to ${n}`, `You are ${boast(ahead, n, lang)}.`.replace('You are ', ahead[0] === 'km' ? 'You are ' : 'You have ')];
}
// What gets copied: one sentence and the link. Only the link unless the visitor is ahead in something.
export function sendBackText(r, s, year, lang, link) {
  const ahead = lead(r, s);
  if (!ahead) return link;
  const y = /^\d{4}$/.test(year) ? year : '', [kind, d] = ahead, x = nf.format(d);
  const line = lang === 'zh'
    ? `我${y ? ` ${y} 年` : '今年'}${kind === 'km' ? `旅行了 ${nf.format(Math.round(s.km))} 公里，比你多 ${x} 公里` : `比你多去 ${x} 個${kind === 'countries' ? '國家' : '城市'}`}。換你看看：`
    : `${kind === 'km' ? `I travelled ${nf.format(Math.round(s.km))} km${y ? ` in ${y}` : ' this year'}, ${x} km more than you` : `${y ? `In ${y} ` : 'This year '}I went to ${x} more ${kind === 'countries' ? (d === 1 ? 'country' : 'countries') : (d === 1 ? 'city' : 'cities')} than you`}. Have a look:`;
  return `${line}\n${link}`;
}
