// After the build: writes /en/ and /zh/ as pages of their own, each already in its language,
// so a search engine finds an English page and a Chinese page at fixed addresses.
// The page at the root stays as it is and follows the visitor's browser.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SITE = 'https://yhuag.github.io/travel-year/';
const built = readFileSync('dist/index.html', 'utf8');

// The app's own English texts, read with the browser globals it expects stood in for.
globalThis.location = { search: '?lang=en', pathname: '/', hostname: 'build', href: 'https://build/' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
if (!globalThis.navigator) globalThis.navigator = { language: 'en' };
const { t } = await import('../src/i18n.js');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
const must = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`lang-pages: not found in the built page: ${from.slice(0, 60)}`);
  return html.replace(from, to);
};

function page(code) {
  let html = built.replaceAll('"./assets/', '"../assets/');
  html = must(html, 'href="sitemap.xml"', 'href="../sitemap.xml"');
  html = must(html, 'href="about/"', `href="${code === 'en' ? 'about/' : '../about/'}"`);
  html = must(html, `<meta property="og:url" content="${SITE}" />`,
    `<meta property="og:url" content="${SITE}${code}/" />\n    <link rel="canonical" href="${SITE}${code}/" />`);
  if (code === 'en') {
    html = must(html, '<html lang="zh-Hant">', '<html lang="en">');
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(t('title'))}</title>`);
    html = html.replace(/(<meta name="description" content=")[^"]*/, `$1${attr(t('description'))}`);
    html = html.replace(/(<meta property="og:title" content=")[^"]*/, `$1${attr(t('title'))}`);
    html = html.replace(/(<meta property="og:description" content=")[^"]*/, '$1Tap a few cities and get a flight-map video and picture of your year. Free, no sign-up.');
    html = must(html, 'content="zh_TW"', 'content="en_US"');
    html = must(html, `content="${SITE}og.jpg"`, `content="${SITE}og-en.jpg"`);
    html = html.replace(/(<[a-z0-9]+\b[^>]*\bdata-t="([^"]+)"[^>]*>)([^<]*)/g, (_, open, key) => open + esc(t(key)));
    html = html.replace(/<[a-z0-9]+\b[^>]*\bdata-t-placeholder="([^"]+)"[^>]*>/g, (tag, key) => tag.replace(/(\s)placeholder="[^"]*"/, `$1placeholder="${attr(t(key))}"`));
    html = html.replace(/<[a-z0-9]+\b[^>]*\bdata-t-label="([^"]+)"[^>]*>/g, (tag, key) => tag.replace(/(\s)aria-label="[^"]*"/, `$1aria-label="${attr(t(key))}"`));
    // Three buttons whose words the app sets itself.
    for (const [id, key] of [['play', 'play'], ['stagePlay', 'play'], ['video', 'video']]) {
      html = html.replace(new RegExp(`(<button id="${id}"[^>]*>)[^<]*`), (_, open) => open + esc(t(key)));
    }
  }
  mkdirSync(`dist/${code}`, { recursive: true });
  writeFileSync(`dist/${code}/index.html`, html);
}
page('en');
page('zh');
console.log('Wrote dist/en/index.html and dist/zh/index.html');
