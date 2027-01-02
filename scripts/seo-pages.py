# Writes the scenario pages: three questions people search for, each answered on a page of
# its own, in Chinese and in English. Run from the repo root: python3 scripts/seo-pages.py
# The pages are plain HTML in public/, so they read the same for people, search engines and
# AI assistants, with no script needed.
import json, os, html

B = 'https://yhuag.github.io/travel-year/'
CSS = '''
:root{--ink:#14213d;--sub:#5c667a;--line:#dde3ea;--paper:#fbfcfd;--route:#1f4fd8}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.7 'PingFang TC','Noto Sans TC',system-ui,sans-serif}
main{max-width:680px;margin:0 auto;padding:40px 22px 72px}
nav{display:flex;justify-content:space-between;font-size:15px;margin-bottom:36px}
a{color:var(--route)}
h1{font-size:clamp(30px,6vw,44px);line-height:1.15;margin:0 0 16px;letter-spacing:-.01em}
h2{font-size:22px;line-height:1.3;margin:44px 0 10px}
h3{font-size:17px;margin:24px 0 4px}
p,li{margin:0 0 12px}
.lead{font-size:19px;color:var(--sub)}
.go{display:inline-block;margin:18px 0 8px;padding:14px 26px;border-radius:14px;background:var(--route);color:#fff;font-weight:700;text-decoration:none}
img{display:block;width:100%;height:auto;border-radius:16px;margin:28px 0 8px;border:1px solid var(--line)}
ol,ul{padding-left:22px}
footer{margin-top:52px;padding-top:18px;border-top:1px solid var(--line);font-size:14px;color:var(--sub)}
'''

L = {
    'zh': dict(tag='zh-Hant', pre='', app=B, img='og.jpg', other='English', otag='en', faq='常見問題', more='也可以看看',
               about='Travel Year 是什麼', foot='城市資料來自 GeoNames（CC BY 4.0），地圖來自 Natural Earth，中文地名來自 Wikidata，機場來自 OurAirports。',
               alt='Travel Year 做出的年度航線圖範例：地球上的航線與國家、城市、航段、里程'),
    'en': dict(tag='en', pre='en/', app=B + 'en/', img='og-en.jpg', other='中文', otag='zh-Hant', faq='Questions and answers', more='Related',
               about='What is Travel Year', foot='City data from GeoNames (CC BY 4.0), map from Natural Earth, Chinese place names from Wikidata, airports from OurAirports.',
               alt='A sample year made with Travel Year: flight routes on a globe with countries, cities, flights and distance'),
}

PAGES = {
    'recap': {
        'zh': dict(
            name='年度旅行回顧',
            title='2026 年度旅行回顧怎麼做：一分鐘把去過的城市畫成航線圖｜Travel Year',
            desc='不用翻相簿、不用整理表格。照順序列出 2026 年去過的城市，免費得到一張寫著國家、城市、航段與里程的年度旅行回顧圖，還有一段會動的航線動畫。',
            h1='2026 年度旅行回顧，一分鐘做好',
            lead='不用翻相簿，也不用整理表格。照順序列出今年去過的城市，就得到一張寫著國家、城市、航段與里程的回顧圖，還有一段會動的航線動畫。免費，不用註冊。',
            go='開始做我的年度回顧',
            sections=[
                ('回顧裡有哪些數字', '<ul><li>去過幾個國家、幾個城市。</li><li>飛了幾段、總共多少公里。</li><li>你的里程在所有 Travel Year 旅人中排第幾名。</li><li>和著名旅程比一比，例如帝王斑蝶的遷徙或麥哲倫的航行。</li></ul><p>里程用兩個城市之間的最短距離估算，是概略數字，適合拿來回顧，不適合拿來報帳。</p>'),
                ('三個步驟', '<ol><li>點選或搜尋你的出發城市。</li><li>照去的順序把其他城市加進來。不記得日期沒關係，只要順序。也可以一次貼上一串，例如「台北、東京、巴黎」或「香港、首爾、倫敦」。</li><li>按播放看動畫，再下載圖片或影片。</li></ol>'),
                ('怎麼發出去', '<p>圖片和影片都有直式、方形、橫式三種尺寸。直式適合 Instagram 限時動態（Story），方形適合貼文，橫式適合放在簡報或部落格。</p><p>你也可以複製自己的連結給朋友。朋友經你的連結進來並做出自己的回顧，你們兩個都會得到一張影片券。</p>'),
            ],
            faq=[
                ('不記得每一趟的日期，可以做嗎？', '可以。Travel Year 只需要城市的順序，不需要日期、航班號碼或訂位紀錄。'),
                ('坐火車或開車去的地方可以放進去嗎？', '可以，任何城市都能加進來。不過每一段都會畫成一條航線，里程也用兩地之間的最短距離估算。'),
                ('可以做 2025 年或其他年份嗎？', '可以。年份可以自己改，也可以只畫一趟旅行，或畫你去過的所有地方。'),
                ('要錢嗎？', '圖片免費、不限次數。每個人的第一支影片免費，之後每支影片需要一張影片券。'),
                ('我的行程會被上傳嗎？', '不會。行程存在你自己的瀏覽器裡。下載或分享時，只有這趟行程的總公里數會匿名計入全站里程，不含城市與名字。'),
            ]),
        'en': dict(
            name='Travel year in review',
            title='Make a 2026 travel recap in a minute | Travel Year',
            desc='No photo albums to dig through and no spreadsheet. List the cities you visited in 2026, in order, and get a free travel year in review: countries, cities, flights, distance, and an animated flight map.',
            h1='Your 2026 travel recap, made in a minute',
            lead='No photo albums to dig through and no spreadsheet. List the cities you visited this year, in order, and get a recap picture with your countries, cities, flights and distance, plus an animated flight map. Free, with no sign-up.',
            go='Make my travel recap',
            sections=[
                ('What the recap shows', '<ul><li>How many countries and cities you visited.</li><li>How many flights you took and the total distance.</li><li>Where your distance ranks among everyone who has made a Travel Year.</li><li>A comparison with famous journeys, such as the monarch butterfly migration or Magellan\'s voyage.</li></ul><p>Distance is estimated from the shortest path between each pair of cities. It is a rough figure, good for looking back, not for expense claims.</p>'),
                ('Three steps', '<ol><li>Tap or search for the city you started from.</li><li>Add the other cities in the order you went. Dates do not matter, only the order. You can also paste a list such as "Taipei, Tokyo, Paris".</li><li>Press play to watch the animation, then download the picture or the video.</li></ol>'),
                ('Sharing it', '<p>The picture and the video come in tall, square and wide sizes. Tall suits Instagram Stories, square suits a post, and wide suits slides or a blog.</p><p>You can also copy your own link for friends. When a friend arrives through it and makes their own recap, you both get a video pass.</p>'),
            ],
            faq=[
                ('I do not remember the dates of my trips. Can I still make one?', 'Yes. Travel Year only needs the order of the cities. It does not need dates, flight numbers or booking records.'),
                ('Can I include places I reached by train or car?', 'Yes, any city can be added. Every leg is drawn as a flight route, though, and its distance is estimated from the shortest path between the two places.'),
                ('Can I make one for 2025 or another year?', 'Yes. The year can be changed, and it works just as well for a single trip or for everywhere you have ever been.'),
                ('Is it free?', 'Pictures are free and unlimited. Everyone\'s first video is free, and each video after that needs a video pass.'),
                ('Is my trip uploaded?', 'No. The trip stays in your own browser. When you download or share, only the trip\'s total distance is added anonymously to the site-wide total, without cities or names.'),
            ]),
    },
    'flight-map': {
        'zh': dict(
            name='免費航線圖製作',
            title='免費航線圖製作：輸入城市或機場代碼，畫出你的飛行地圖｜Travel Year',
            desc='免費的線上航線圖製作工具。輸入城市名或機場代碼（TPE、HKG、KUL），就在地球上畫出每一段飛行路線，下載成圖片或影片。不用註冊，不用安裝 App。',
            h1='免費畫出你的飛行航線圖',
            lead='輸入城市名或機場代碼，Travel Year 就在地球上把每一段飛行路線畫出來，還能下載成圖片或影片。不用註冊，不用安裝 App，手機和電腦都能用。',
            go='開始畫我的航線圖',
            sections=[
                ('四種輸入方式', '<ul><li>直接點選常見城市。</li><li>搜尋城市名，中文、英文、日文、韓文都可以。</li><li>輸入三碼機場代碼，例如 TPE、HKG、KUL、NRT。</li><li>一次貼上一整串，例如「HKG-NRT-LHR-HKG」或「台北、東京、巴黎」。</li></ul>'),
                ('畫出來是什麼樣子', '<p>一顆地球，航線照你去的順序一段一段飛出來，旁邊寫著國家數、城市數、航段數與總里程。有白天與夜晚兩種樣式，直式、方形、橫式三種尺寸。</p>'),
                ('和航班記錄 App 有什麼不同', '<p>航班記錄 App 會追蹤每一班飛機的時間、機型和延誤，需要帳號，通常也要匯入過去的紀錄。</p><p>Travel Year 只做一件事：把你列出的城市畫成一張好看的航線圖。它不會追蹤航班，也不會自動記住你以前飛過哪裡。如果你只是想要一張圖或一段影片，這樣最快。</p>'),
            ],
            faq=[
                ('支援哪些機場代碼？', '支援國際通用的三碼機場代碼（IATA 代碼），例如 TPE、HKG、KUL、SIN、NRT。也可以直接打城市名。'),
                ('可以一次輸入很多個城市嗎？', '可以。把一整串城市或機場代碼貼進搜尋框，Travel Year 會照順序全部加進來。'),
                ('里程是怎麼算的？', '每一段用兩個城市之間在地球表面的最短距離估算，再加總。實際航線會稍長一些，所以這是概略數字。'),
                ('需要註冊或安裝 App 嗎？', '不用。打開網頁就能用，手機和電腦的瀏覽器都可以。'),
                ('航線圖可以下載嗎？', '可以。圖片免費、不限次數下載；影片每個人第一支免費。'),
            ]),
        'en': dict(
            name='Free flight map maker',
            title='Free flight map maker: cities or airport codes | Travel Year',
            desc='A free online flight map maker. Type city names or airport codes (TPE, NRT, CDG) and every route is drawn on a globe, ready to download as a picture or a video. No sign-up and no app.',
            h1='Draw your flight route map, free',
            lead='Type city names or airport codes and Travel Year draws every route on a globe, ready to download as a picture or a video. No sign-up and nothing to install. It works on a phone or a computer.',
            go='Draw my flight map',
            sections=[
                ('Four ways to add places', '<ul><li>Tap a common city.</li><li>Search by city name, in English, Chinese, Japanese or Korean.</li><li>Type a three-letter airport code, such as TPE, NRT or CDG.</li><li>Paste a whole list at once, such as "TPE-NRT-CDG-TPE" or "Taipei, Tokyo, Paris".</li></ul>'),
                ('What the map looks like', '<p>A globe, with each route drawn in the order you flew it, next to your count of countries, cities and flights and your total distance. It comes in a day and a night style, and in tall, square and wide sizes.</p>'),
                ('How it differs from a flight-tracking app', '<p>A flight-tracking app follows the time, aircraft and delays of each flight. It needs an account, and usually an import of your past flights.</p><p>Travel Year does one thing: it turns the cities you list into a good-looking route map. It does not track flights, and it does not remember where you flew before. If all you want is a picture or a video, it is the quickest way.</p>'),
            ],
            faq=[
                ('Which airport codes work?', 'Standard three-letter airport codes (IATA codes), such as TPE, NRT, LAX and CDG. You can also just type the city name.'),
                ('Can I add many cities at once?', 'Yes. Paste a whole list of cities or airport codes into the search box and Travel Year adds them all in order.'),
                ('How is the distance worked out?', 'Each leg is estimated from the shortest path between the two cities over the surface of the Earth, and the legs are added up. Real flight paths are a little longer, so the figure is approximate.'),
                ('Do I need an account or an app?', 'No. It runs in the browser on a phone or a computer.'),
                ('Can I download the map?', 'Yes. Pictures are free and unlimited, and everyone\'s first video is free.'),
            ]),
    },
    'travel-video': {
        'zh': dict(
            name='旅行動畫地圖影片',
            title='旅行動畫地圖影片：做一支航線動畫，發限時動態（Story）或 Reels｜Travel Year',
            desc='不用剪輯軟體。列出去過的城市，Travel Year 就做出一支地球轉動、航線逐段飛出的旅行動畫影片，有直式、方形、橫式，適合 Instagram 限時動態、Reels 與 Threads。',
            h1='做一支會動的旅行地圖影片',
            lead='不用剪輯軟體。列出你去過的城市，Travel Year 就做出一支地球轉動、航線一段一段飛出來的影片，直接下載發到限時動態、Reels 或 Threads。',
            go='開始做我的影片',
            sections=[
                ('影片長什麼樣子', '<p>地球慢慢轉動，航線照你去的順序一段一段飛出來，每到一個城市就標上名字。結尾是一張總結：國家、城市、航段、里程，還有你在所有旅人中的名次。</p>'),
                ('適合發在哪裡', '<ul><li>直式：Instagram 限時動態（Story）、Reels、短影音。</li><li>方形：Instagram 與 Threads 貼文。</li><li>橫式：簡報、部落格、影片平台。</li></ul><p>影片沒有聲音，你可以在發文時加上自己喜歡的音樂。</p>'),
                ('影片要錢嗎', '<p>每個人的第一支影片免費。之後每支影片需要一張影片券，用了之後 24 小時內可以重複下載。</p><p>影片券的取得方式：把你的連結分享給朋友，朋友進來並做出自己的作品，你們兩個各得一張。成為支持者（一次 2 美元起）就不需要影片券。圖片則一直免費、不限次數。</p>'),
            ],
            faq=[
                ('需要剪輯軟體或動畫技巧嗎？', '不用。只要列出城市，動畫和影片都是自動做好的。'),
                ('手機可以做嗎？', '可以。請用 Safari 或 Chrome 開啟；Instagram、Threads、LINE、WhatsApp 等 App 的內建瀏覽器會擋下載，請點右上角選「在瀏覽器中開啟」。'),
                ('影片是在哪裡製作的？', '影片由你自己的瀏覽器直接錄製，不經過伺服器。錄製時請把畫面留在前面，不要切換到別的 App。'),
                ('影片有聲音嗎？', '沒有。發到 Instagram 或其他平台時，可以用平台內建的音樂功能加上配樂。'),
                ('影片上會有 Travel Year 的標記嗎？', '畫面角落會有一行小小的 Travel Year 網址，方便看到的人找到這個工具。'),
            ]),
        'en': dict(
            name='Animated travel map video',
            title='Animated travel map video for Stories and Reels | Travel Year',
            desc='No editing software. List the cities you visited and Travel Year makes an animated travel map video, with a turning globe and each flight drawn in order, in tall, square and wide sizes for Instagram Stories, Reels and Threads.',
            h1='Make an animated travel map video',
            lead='No editing software. List the cities you visited and Travel Year makes a video of a turning globe with each flight drawn in order, ready to download and post to Stories, Reels or Threads.',
            go='Make my video',
            sections=[
                ('What the video looks like', '<p>The globe turns slowly and each flight is drawn in the order you went, with every city named as you arrive. It ends on a summary: countries, cities, flights, distance, and your rank among all travellers.</p>'),
                ('Where it fits', '<ul><li>Tall: Instagram Stories, Reels and other short video.</li><li>Square: posts on Instagram and Threads.</li><li>Wide: slides, blogs and video sites.</li></ul><p>The video has no sound, so you can add music you like when you post it.</p>'),
                ('What the video costs', '<p>Everyone\'s first video is free. After that each video needs a video pass, and a used pass keeps downloads open for 24 hours.</p><p>To get a pass, share your link with a friend: when they arrive and make something of their own, you each get one. Supporters, from US$2 once, need no passes. Pictures are always free and unlimited.</p>'),
            ],
            faq=[
                ('Do I need editing software or animation skills?', 'No. You list the cities, and the animation and the video are made for you.'),
                ('Does it work on a phone?', 'Yes. Open it in Safari or Chrome. The browsers built into apps such as Instagram, Threads and LINE block downloads, so tap the menu at the top right and choose Open in browser.'),
                ('Where is the video made?', 'Your own browser records it, and it never passes through a server. Keep the page in front while it records, without switching to another app.'),
                ('Does the video have sound?', 'No. You can add music with the tools built into Instagram or wherever you post it.'),
                ('Is there a Travel Year mark on the video?', 'A small line with the Travel Year address sits in a corner, so people who see it can find the tool.'),
            ]),
    },
}


def page(slug, lang):
    c, p = L[lang], PAGES[slug][lang]
    other = 'en' if lang == 'zh' else 'zh'
    url = f"{B}{c['pre']}{slug}/"
    e = html.escape
    ld = [
        {"@context": "https://schema.org", "@type": "WebApplication", "name": "Travel Year", "url": c['app'],
         "applicationCategory": "TravelApplication", "operatingSystem": "Any (web browser)", "inLanguage": ["zh-Hant", "en"],
         "description": p['desc'], "isAccessibleForFree": True,
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}, "image": B + c['img']},
        {"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": c['tag'],
         "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in p['faq']]},
    ]
    body = ''.join(f'<h2>{h}</h2>{t}' for h, t in p['sections'])
    body += f"<h2>{c['faq']}</h2>" + ''.join(f'<h3>{e(q)}</h3><p>{e(a)}</p>' for q, a in p['faq'])
    links = [f'<li><a href="{B}{c["pre"]}{s}/">{e(PAGES[s][lang]["name"])}</a></li>' for s in PAGES if s != slug]
    links.append(f'<li><a href="{B}{c["pre"]}about/">{c["about"]}</a></li>')
    body += f"<h2>{c['more']}</h2><ul>{''.join(links)}</ul>"
    return f'''<!doctype html>
<html lang="{c['tag']}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{e(p['title'])}</title>
<meta name="description" content="{e(p['desc'])}" />
<link rel="canonical" href="{url}" />
<link rel="alternate" hreflang="zh-Hant" href="{B}{slug}/" />
<link rel="alternate" hreflang="en" href="{B}en/{slug}/" />
<meta property="og:title" content="{e(p['title'])}" />
<meta property="og:description" content="{e(p['desc'])}" />
<meta property="og:type" content="article" />
<meta property="og:url" content="{url}" />
<meta property="og:image" content="{B}{c['img']}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="theme-color" content="#14213D" />
<style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body>
<main>
<nav><a href="{c['app']}">Travel Year</a><a href="{B}{L[other]['pre']}{slug}/" hreflang="{c['otag']}">{c['other']}</a></nav>
<h1>{e(p['h1'])}</h1>
<p class="lead">{e(p['lead'])}</p>
<a class="go" href="{c['app']}">{e(p['go'])}</a>
<img src="{B}{c['img']}" width="1200" height="630" alt="{e(c['alt'])}" />
{body}
<footer>{c['foot']} <a href="{c['app']}">Travel Year</a></footer>
</main>
</body>
</html>
'''


for slug in PAGES:
    for lang in L:
        d = f"public/{L[lang]['pre']}{slug}"
        os.makedirs(d, exist_ok=True)
        open(f'{d}/index.html', 'w', encoding='utf8').write(page(slug, lang))
        print('wrote', d)
