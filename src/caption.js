// One line that sums up a year, to travel with a shared picture or video.
import { rivals } from './data/rivals.js';

const nf = new Intl.NumberFormat('en-US');

export function captionLine({ km, allAir }, year, lang) {
  let below = -1;
  while (below + 1 < rivals.length && rivals[below + 1].km <= km) below++;
  const rank = rivals.length - below, next = rivals[below + 1];
  const gap = next ? next.km - km : 0, short = gap < 100 ? Math.round(gap * 10) / 10 : nf.format(Math.round(gap));
  const far = nf.format(Math.round(km)), y = /^\d{4}$/.test(year) ? year : '';
  return lang === 'zh'
    ? `我${y ? ` ${y} 年` : '今年'}${allAir ? '飛了' : '旅行了'} ${far} 公里，排第 ${rank} 名${next ? `，離${next.name.zh}還差 ${short} 公里` : '，排行榜上已經沒有對手了'}。換你了 ✈️`
    : `I ${allAir ? 'flew' : 'travelled'} ${far} km${y ? ` in ${y}` : ' this year'}: #${rank}${next ? `, ${short} km behind ${next.name.en}` : ', no one left to beat'}. Your turn ✈️`;
}
