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
  description: ['點幾個城市，就能得到一段年度航線動畫與海報：國家、城市、航段、里程，還有你在旅行家排行榜上的名次。免費、免註冊。',
    'Tap a few cities and get an animated flight map and poster of your year: countries, cities, flights, distance, and your rank among history\'s great travellers. Free, no sign-up.'],
  heading: ['我的年度飛行旅程', 'My year in flights'],
  intro: ['加入今年去過的城市，就會畫成一張會動的航線圖。',
    'Add the cities you visited this year and watch them become one animated flight map.'],
  name: ['我的名字', 'My name'],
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
  tall: ['直式', 'Tall'],
  square: ['方形', 'Square'],
  wide: ['橫式', 'Wide'],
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
  png: ['下載圖片', 'Save image'],
  video: ['下載影片', 'Save video'],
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
  addedFirst: ['已加入 {name}，範例已清掉。接著加入下一站。', 'Added {name}. The sample is cleared; add your next stop.'],
  undo: ['復原', 'Undo'],
  guide: ['先加入你今年出發的城市，下面的範例會自動換掉。', 'Start with the city you set out from. The sample below makes way for it.'],
  addedMany: ['已加入 {n} 站', 'Added {n} stops'],
  addedSkipped: ['已加入 {n} 站，略過：{list}', 'Added {n} stops, skipped: {list}'],
  bulkAdd: ['一次加入 {n} 站', 'Add {n} stops at once'],
  bulkMissing: ['找不到：{list}。這幾個會略過，可以之後再個別加入。', 'Not found: {list}. These will be skipped; you can add them one by one later.'],
  bulkNone: ['這串文字裡找不到認得的城市。試試用頓號或逗號分開，例如「台北、東京、巴黎」。', 'No cities recognised in this text. Try separating them with commas, like Taipei, Tokyo, Paris.'],
  notFound: ['找不到這個地方。試試英文名稱或機場代碼，或直接在地球上點它的位置。', 'Not found. Try another spelling or the airport code, or tap its spot on the globe.'],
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
  supportOpen: ['拿掉海報右下角的網址 · 成為支持者', 'Remove the site address · Become a supporter'],
  supporterOn: ['支持者版已解鎖，海報右下角的網址已拿掉', 'Supporter unlocked: the site address is off your poster'],
  signLabel: ['想在右下角簽上自己的名字嗎？（選填）', 'Sign the bottom-right corner? (optional)'],
  signPlaceholder: ['例如 @yourname；留空就什麼都不顯示', 'e.g. @yourname. Leave empty to show nothing'],
  saveSupport: ['想拿掉右下角的網址？成為支持者', 'Want the site address off your poster? Become a supporter'],
  payTitle: ['支持 Travel Year', 'Support Travel Year'],
  payLead: ['這個工具免費，也會一直免費。喜歡的話請我喝杯咖啡，你會得到：', 'Travel Year is free and stays free. If you enjoy it, buy me a coffee and you get:'],
  payItem1: ['拿掉海報和影片右下角的網址', 'No site address on your poster and video'],
  payItem2: ['或在那裡簽上自己的名字，例如 @yourname', 'Or your own signature there, like @yourname'],
  payItem3: ['之後新增的支持者樣式', 'Supporter styles as they are added'],
  payPrice: ['自由定價，最低 US$2。一次付清，之後每一年都能用。', 'Pay what you want, from US$2. One-time payment, yours to use every year.'],
  payGo: ['前往付款', 'Continue to checkout'],
  paySoon: ['付款頁面還在準備中，很快開放。', 'Checkout is not open yet. Coming soon.'],
  payCode: ['已經付款了？貼上收據裡的序號（License key）', 'Already paid? Paste the license key from your receipt'],
  payUnlock: ['解鎖', 'Unlock'],
  payChecking: ['檢查中…', 'Checking…'],
  payThanks: ['謝謝你的支持！換裝置或瀏覽器時，再貼一次收據信裡的序號就好。', 'Thank you for your support! On a new device or browser, paste the key from your receipt email again.'],
  payFind: ['換了裝置或找不到序號？<a href="https://gumroad.com/license-key-lookup" target="_blank" rel="noopener">用購買時的 Email 找回</a>', 'New device, or lost your key? <a href="https://gumroad.com/license-key-lookup" target="_blank" rel="noopener">Look it up with your purchase email</a>'],
  keepKey: ['換裝置或瀏覽器時，再貼一次收據信裡的序號就能用。', 'On a new device or browser, paste the key from your receipt email again.'],
  'pay.empty': ['請貼上付款後收到的序號。', 'Paste the license key from your receipt.'],
  'pay.closed': ['付款還沒開放，序號暫時無法驗證。', 'Checkout is not open yet, so keys cannot be checked.'],
  'pay.offline': ['連不上付款服務，請檢查網路後再試一次。', 'Could not reach the payment service. Check your connection and try again.'],
  'pay.unknown': ['找不到這組序號。請確認是否完整貼上收據信裡的 License key。', 'That key was not found. Check that you pasted the whole license key from your receipt email.'],
  'pay.refunded': ['這筆付款已經退款，序號不能再使用。', 'This purchase was refunded, so the key no longer works.'],
  'pay.overused': ['這組序號已在太多裝置上用過。需要協助請回覆收據信。', 'This key has been used on too many devices. Reply to your receipt email for help.'],
  videoFree: ['免費 1 次', '1 free'],
  videoLeft: ['剩 {n} 次', '{n} left'],
  clubOpen: ['邀請朋友，換影片下載次數 · 已換 {a}/{cap}', 'Invite friends for video downloads · {a}/{cap} earned'],
  clubTitle: ['邀請朋友，換影片下載次數', 'Invite friends, earn video downloads'],
  clubOut: ['影片下載次數用完了', 'You are out of video downloads'],
  clubHow: ['朋友用你的連結做出第一張圖，你們各得 1 次影片下載。', 'When a friend makes their first picture through your link, you each get 1 video download.'],
  clubCount: ['已換 {a}/{cap} 次', '{a} of {cap} earned'],
  clubDay: ['用掉 1 次後，24 小時內可以重複下載。', 'Using 1 opens video downloads for 24 hours.'],
  clubCopy: ['複製我的邀請連結', 'Copy my invite link'],
  clubCopied: ['已複製邀請連結，貼給朋友吧', 'Invite link copied. Paste it to a friend.'],
  clubSupport: ['或成為支持者，影片無限下載', 'Or become a supporter for unlimited video'],
  joined: ['你是朋友邀請來的。存下第一張圖或影片後，你和朋友各得 1 次影片下載。', 'A friend invited you. Save your first picture or video and you each get 1 video download.'],
  thanked: ['你和邀請你的朋友各得到 1 次影片下載。', 'You and the friend who invited you each got 1 video download.'],
  gifted: ['你收到一張影片券，多了 1 次影片下載。', 'You received a video pass: 1 more video download.'],
  giftGone: ['這張影片券已經被別人用掉了。', 'This video pass has already been used.'],
  giftMake: ['送朋友一張影片券 · 今天還有 {n} 張', 'Give a friend a video pass · {n} left today'],
  giftNone: ['今天的影片券送完了，明天再來', 'Today\'s video passes are gone. Back tomorrow.'],
  giftCopied: ['已複製影片券連結。傳給一位朋友，第一個打開的人得到 1 次影片下載。', 'Video pass link copied. Send it to one friend: the first to open it gets 1 video download.'],
  board: ['{n} 位旅人一起飛了 {km} km，繞地球 {laps} 圈', '{n} travellers have flown {km} km together: {laps} times around the Earth'],
  boardMoon: ['下一站：月球 {pct}%', 'Next stop: the Moon, {pct}%'],
  boardSun: ['下一站：太陽 {pct}%', 'Next stop: the Sun, {pct}%'],
  creditsClub: ['行程存在你的瀏覽器裡。存下圖片或影片時，只有這趟行程的總公里數會匿名計入全站里程，不含城市與名字。城市資料來自 <a href="https://www.geonames.org/" rel="noopener">GeoNames</a>（CC BY 4.0），地圖來自 Natural Earth，中文地名來自 Wikidata。排行榜的里程是概略估算，僅供娛樂。',
    'Your trip stays in your browser. When you save a picture or video, only the trip\'s total distance is added, anonymously, to the shared distance board: no cities, no name. City data from <a href="https://www.geonames.org/" rel="noopener">GeoNames</a> (CC BY 4.0), map from Natural Earth, Chinese place names from Wikidata. Leaderboard distances are rough estimates, for fun only.'],
  payLeadClub: ['做圖和下載圖片永遠免費。喜歡的話請我喝杯咖啡，你會得到：', 'Making and downloading pictures is free and stays free. If you enjoy it, buy me a coffee and you get:'],
  payItemClub: ['影片無限下載，每天 5 張影片券可以送朋友', 'Unlimited video downloads, and 5 video passes a day to give to friends'],
  sectionStyle: ['海報樣式', 'Poster style'],
  sectionSave: ['看成果、存下來', 'Watch and save'],
  rowFormat: ['比例', 'Shape'],
  rowTheme: ['底色', 'Theme'],
  rowColor: ['航線', 'Route'],
  rowLine: ['線條', 'Line'],
  clubRowTitle: ['影片下載', 'Video downloads'],
  clubRowSub: ['邀請朋友換更多 · 已換 {a}/{cap}', 'Invite friends for more · {a}/{cap} earned'],
  clubOpenDay: ['今天不限次數', 'Open today'],
  supportRowTitle: ['成為支持者', 'Become a supporter'],
  supportRowSub: ['影片無限下載，每天送朋友 5 張影片券', 'Unlimited video, 5 passes a day for friends'],
  aboutHead: ['資料來源與隱私', 'Data sources and privacy'],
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
