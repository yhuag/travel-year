// Two languages, picked once per page load: a saved choice, else ?lang=, else the browser's.
// Switching saves the choice and reloads, so nothing has to re-render in place.
const KEY = 'travel-year:lang';
const asked = new URLSearchParams(location.search).get('lang');
const saved = localStorage.getItem(KEY);
const pick = (v) => (v === 'en' || v === 'zh' ? v : null);
export const lang = pick(asked) || pick(saved) || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
export function setLang(next) {
  localStorage.setItem(KEY, next);
  const url = new URL(location.href);
  url.searchParams.delete('lang'); // or a ?lang= in the address would win over the new choice
  location.replace(url);
}

// key: [中文, English]
const TEXT = {
  title: ['Travel Year：把一整年的旅行畫成一張航線圖', 'Travel Year: your year of travel as one flight map'],
  description: ['點幾個城市，就能得到一段年度航線動畫與海報：國家、城市、航段、里程，還有你在旅行家排行榜上的名次。免費、免註冊，行程只存在你的瀏覽器裡。',
    'Tap a few cities and get an animated flight map and poster of your year: countries, cities, flights, distance, and your rank among history\'s great travellers. Free, no sign-up, and your trip stays in your browser.'],
  heading: ['我的年度飛行旅程', 'My year in flights'],
  intro: ['照順序加入今年去過的城市就好，不用填日期。可以點城市、點地球，或貼上整串行程。',
    'Add the cities you visited this year, in order. No dates needed. Tap a city, tap the globe, or paste a whole itinerary.'],
  name: ['名字', 'Name'],
  namePlaceholder: ['顯示在圖上的名字', 'Name shown on the poster'],
  year: ['年份', 'Year'],
  searchPlaceholder: ['加入城市，或貼上整串：台北、東京、TPE-NRT', 'Add a city, or paste a list: Taipei, Tokyo, TPE-NRT'],
  searchLabel: ['加入城市', 'Add a city'],
  pickerLabel: ['點一下加入城市', 'Tap to add a city'],
  orderTip: ['照去的順序排就好，不用填日期。按住一列可以拖曳調整。', 'Just list them in the order you went. No dates needed. Press and hold a row to drag it.'],
  stopsLabel: ['行程順序', 'Itinerary order'],
  empty: ['還沒有行程。先加入出發的城市，再照順序加入每一站，不用填日期。', 'No stops yet. Add where you started, then each stop in order. No dates needed.'],
  home: ['回到出發地', 'Back to start'],
  clear: ['清空行程', 'Clear trip'],
  formatLabel: ['畫面比例', 'Picture shape'],
  tall: ['直式 9:16', 'Tall 9:16'],
  square: ['方形 1:1', 'Square 1:1'],
  wide: ['橫式 16:9', 'Wide 16:9'],
  themeLabel: ['配色', 'Theme'],
  day: ['白晝', 'Day'],
  night: ['夜航', 'Night'],
  colorLabel: ['航線顏色', 'Route colour'],
  colorNamed: ['航線顏色：{name}', 'Route colour: {name}'],
  lineLabel: ['航線線條', 'Route line'],
  solid: ['實線', 'Solid'],
  dash: ['虛線', 'Dashed'],
  play: ['播放動畫', 'Play animation'],
  stop: ['停止', 'Stop'],
  png: ['下載圖片', 'Download image'],
  video: ['下載影片', 'Download video'],
  cancelVideo: ['取消錄製', 'Cancel recording'],
  share: ['複製連結', 'Copy link'],
  credits: ['行程只存在你的瀏覽器裡，不會上傳。城市資料來自 <a href="https://www.geonames.org/" rel="noopener">GeoNames</a>（CC BY 4.0），地圖來自 Natural Earth，中文地名來自 Wikidata。排行榜的里程是概略估算，僅供娛樂。',
    'Your trip stays in your browser and is never uploaded. City data from <a href="https://www.geonames.org/" rel="noopener">GeoNames</a> (CC BY 4.0), map from Natural Earth, Chinese place names from Wikidata. Leaderboard distances are rough estimates, for fun only.'],
  canvasLabel: ['年度航線圖預覽。靜止時可拖曳轉動地球，點一下地球加入該處的城市。', 'Preview of your flight map. When it is still, drag to turn the globe, or tap the globe to add the city there.'],
  inApp: ['這是 App 的內建瀏覽器，存不了圖片和影片。請點右上角「⋯」選「在瀏覽器中開啟」。', 'This is an in-app browser, which cannot save images or videos. Tap ⋯ at the top right and choose Open in browser.'],
  inAppSheet: ['按了沒有反應？App 的內建瀏覽器會擋下載，請點右上角的「⋯」選「在瀏覽器中開啟」。', 'Nothing happened? In-app browsers block downloads. Tap ⋯ at the top right and choose Open in browser.'],
  openChrome: ['用 Chrome 開啟', 'Open in Chrome'],
  imageReady: ['圖片做好了', 'Your image is ready'],
  videoReady: ['影片做好了', 'Your video is ready'],
  imageReadyNote: ['圖片做好了，請在跳出的視窗按儲存', 'Your image is ready. Save it from the window that opened.'],
  videoReadyNote: ['影片做好了，請在跳出的視窗按儲存', 'Your video is ready. Save it from the window that opened.'],
  saveShare: ['儲存或分享', 'Save or share'],
  saveFile: ['下載檔案', 'Download file'],
  holdToSave: ['也可以長按上面的圖片來儲存。', 'You can also press and hold the image to save it.'],
  shareBlocked: ['這個瀏覽器不讓網頁分享檔案，請改按「下載檔案」，或改用 Chrome、Safari 開啟。', 'This browser will not let a page share files. Use Download file, or open the site in Chrome or Safari.'],
  close: ['關閉', 'Close'],
  posterAlt: ['你的 Travel Year 海報', 'Your Travel Year poster'],
  legTitle: ['切換飛行或陸路', 'Switch between flight and ground'],
  air: ['飛行', 'Flight'],
  ground: ['陸路', 'Ground'],
  start: ['出發', 'Start'],
  gripTitle: ['拖曳調整順序', 'Drag to reorder'],
  remove: ['移除 {name}', 'Remove {name}'],
  mine: ['我的', 'Mine'],
  'region.亞洲': ['亞洲', 'Asia'],
  'region.歐洲': ['歐洲', 'Europe'],
  'region.美洲': ['美洲', 'Americas'],
  'region.其他': ['其他', 'Elsewhere'],
  added: ['已加入 {name}', 'Added {name}'],
  addedMany: ['已加入 {n} 站', 'Added {n} stops'],
  addedSkipped: ['已加入 {n} 站，略過：{list}', 'Added {n} stops, skipped: {list}'],
  bulkAdd: ['一次加入 {n} 站', 'Add {n} stops at once'],
  bulkMissing: ['找不到：{list}。這幾個會略過，可以之後再個別加入。', 'Not found: {list}. These will be skipped; you can add them one by one later.'],
  bulkNone: ['這串文字裡找不到認得的城市。試試用頓號或逗號分開，例如「台北、東京、巴黎」。', 'No cities recognised in this text. Try separating them with commas, like Taipei, Tokyo, Paris.'],
  notFound: ['找不到這個城市。試試英文名稱，或附近的大城市。', 'City not found. Try another spelling, or a bigger city nearby.'],
  copied: ['已複製連結，貼給朋友就能看到這趟行程', 'Link copied. Paste it to a friend to show this trip.'],
  copyPrompt: ['複製這個連結：', 'Copy this link:'],
  imageSaved: ['已下載圖片', 'Image downloaded'],
  videoSaved: ['已下載影片（{ext}）', 'Video downloaded ({ext})'],
  noVideo: ['這個瀏覽器不支援錄製影片，請改用 Chrome、Edge 或 Safari。', 'This browser cannot record video. Try Chrome, Edge or Safari.'],
  recordingNote: ['錄製中，約 {n} 秒。請停留在這個分頁。', 'Recording, about {n} seconds. Please stay on this tab.'],
  recordingCancelled: ['已取消錄製', 'Recording cancelled'],
  'color.blue': ['霧藍', 'Misty blue'],
  'color.purple': ['薰衣草', 'Lavender'],
  'color.red': ['莓果粉', 'Berry pink'],
  'color.peach': ['蜜桃', 'Peach'],
  'color.gold': ['奶油黃', 'Butter'],
  'color.green': ['抹茶', 'Matcha'],
  'color.ink': ['墨灰', 'Ink'],
  switchTo: ['EN', '中文'],
  switchLabel: ['Switch to English', '切換成中文'],
};

export function t(key, vars) {
  const pair = TEXT[key];
  let text = pair ? pair[lang === 'zh' ? 0 : 1] : key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, v);
  return text;
}
export const listJoin = (items) => items.join(lang === 'zh' ? '、' : ', ');
// A city's display name: Chinese where we have one and the page is in Chinese.
export const cityName = (c) => (lang === 'zh' && c.zh) || c.name;

// Fills in the page's fixed text. Markup carries only keys: data-t (text), data-t-html,
// data-t-placeholder, data-t-label (aria-label).
export function translatePage() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  document.title = t('title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-html]')) el.innerHTML = t(el.dataset.tHtml);
  for (const el of document.querySelectorAll('[data-t-placeholder]')) el.placeholder = t(el.dataset.tPlaceholder);
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
}
