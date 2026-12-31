// One line that sums up a year, to travel with a shared picture or video.
import { rivals } from './data/rivals.js';
import { rankAmong } from './data/spread.js';

const nf = new Intl.NumberFormat('en-US');

// A friend's trip, as the visitor who opened their link sees it: whose year, then how far and what rank.
export function guestLines({ km }, year, lang, name, world = false) {
  let below = -1;
  while (below + 1 < rivals.length && rivals[below + 1].km <= km) below++;
  const far = nf.format(Math.round(km)), y = /^\d{4}$/.test(year) ? year : '';
  const among = world ? rankAmong(km) : null, rank = among ? nf.format(among.rank) : rivals.length - below;
  return lang === 'zh'
    ? [`${name || '朋友'}的 ${y || '年度'}${y ? ' 年' : ''}航線圖`, `${far} 公里，${among ? `${nf.format(among.of)} 位旅人中` : ''}排第 ${rank} 名。換你做一張：`]
    : [`${name || 'A friend'}\u2019s ${y || 'year'} in flights`, `${far} km, #${rank}${among ? ` of ${nf.format(among.of)} travellers` : ''}. Now make yours:`];
}

export function captionLine({ km, allAir }, year, lang, world = false) {
  let below = -1;
  while (below + 1 < rivals.length && rivals[below + 1].km <= km) below++;
  const among = world ? rankAmong(km) : null, rank = among ? nf.format(among.rank) : rivals.length - below, next = rivals[below + 1];
  const gap = next ? next.km - km : 0, short = gap < 100 ? Math.round(gap * 10) / 10 : nf.format(Math.round(gap));
  const far = nf.format(Math.round(km)), y = /^\d{4}$/.test(year) ? year : '';
  return lang === 'zh'
    ? `我${y ? ` ${y} 年` : '今年'}${allAir ? '飛了' : '旅行了'} ${far} 公里，${among ? `在 Travel Year ${nf.format(among.of)} 位旅人中` : ''}排第 ${rank} 名${next ? `，離${next.name.zh}還差 ${short} 公里` : '，排行榜上已經沒有對手了'}。換你了 ✈️`
    : `I ${allAir ? 'flew' : 'travelled'} ${far} km${y ? ` in ${y}` : ' this year'}: #${rank}${among ? ` of ${nf.format(among.of)} Travel Year travellers` : ''}${next ? `, ${short} km behind ${next.name.en}` : ', no one left to beat'}. Your turn ✈️`;
}
