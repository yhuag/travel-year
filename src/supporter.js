// Supporter edition: a one-off payment that lets you take the site address off the poster,
// or put your own signature there instead.
//
// To switch it on, fill in the two values below from the Gumroad product.
// Until `checkout` is set, visitors never see any of this; it only shows on localhost
// (where the code PREVIEW unlocks it) or with ?supporter=preview in the address.
export const STORE_SETUP = {
  checkout: '',   // the product page, e.g. https://yourname.gumroad.com/l/travel-year
  productId: '',  // the product's ID, shown next to "Generate a unique license key" on its Content page
  price: '自由定價，最低 US$2',
};
const MAX_USES = 20; // one purchase unlocks a handful of browsers, not the whole internet

const KEY = 'travel-year:supporter';
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

export const supporterOffered = Boolean(STORE_SETUP.checkout) || LOCAL
  || new URLSearchParams(location.search).get('supporter') === 'preview';

let saved; // read once: the poster asks on every frame
function read() {
  if (saved) return saved;
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { saved = {}; }
  return saved;
}
function write(next) { saved = next; localStorage.setItem(KEY, JSON.stringify(next)); }
export const isSupporter = () => Boolean(read().code);
export const signature = () => (read().sign || '').slice(0, 30);
export function setSignature(text) {
  write({ ...read(), sign: text.slice(0, 30) });
}

// Checks a purchase code. Resolves with '' when it is accepted, or a sentence saying why not.
// The check is Gumroad's licence lookup, which a browser may call without a secret.
export async function unlock(raw) {
  const code = raw.trim();
  if (!code) return '請貼上付款後收到的序號。';
  if (LOCAL && code === 'PREVIEW') return accept(code);
  if (!STORE_SETUP.checkout || !STORE_SETUP.productId) return '付款還沒開放，序號暫時無法驗證。';
  let answer;
  try {
    const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      body: new URLSearchParams({ product_id: STORE_SETUP.productId, license_key: code }),
    });
    answer = await res.json(); // an unknown code comes back as 404 with success: false
  } catch {
    return '連不上付款服務，請檢查網路後再試一次。';
  }
  if (!answer.success) return '找不到這組序號。請確認是否完整貼上（收據信裡的 License key）。';
  const bought = answer.purchase || {};
  if (bought.refunded || bought.chargebacked || bought.disputed) return '這筆付款已經退款，序號不能再使用。';
  if (answer.uses > MAX_USES) return '這組序號已在太多裝置上用過。需要協助請回覆收據信。';
  return accept(code);
}
function accept(code) {
  write({ ...read(), code });
  return '';
}
