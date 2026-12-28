// Supporter edition: a one-off payment that lets you take the site address off the poster,
// or put your own signature there instead.
//
// To switch it on, fill in the two values below from the payment provider's dashboard.
// Until `checkout` is set, visitors never see any of this; it only shows on localhost
// (where the code PREVIEW unlocks it) or with ?supporter=preview in the address.
export const STORE_SETUP = {
  checkout: '',   // the product's checkout page, e.g. https://yourstore.lemonsqueezy.com/buy/…
  productId: 0,   // the product's numeric id, so codes bought for something else are refused
  price: '自由定價，最低 US$2',
};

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
// The check is Lemon Squeezy's licence activation, which a browser may call without a secret.
export async function unlock(raw) {
  const code = raw.trim();
  if (!code) return '請貼上付款後收到的序號。';
  if (LOCAL && code === 'PREVIEW') return accept(code);
  if (!STORE_SETUP.checkout) return '付款還沒開放，序號暫時無法驗證。';
  let answer;
  try {
    const res = await fetch('https://api.lemonsqueezy.com/v1/licenses/activate', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ license_key: code, instance_name: 'Travel Year' }),
    });
    answer = await res.json();
  } catch {
    return '連不上付款服務，請檢查網路後再試一次。';
  }
  if (!answer.activated) return '這組序號無法使用。請確認是否完整貼上，或是否已在太多裝置上用過。';
  if (STORE_SETUP.productId && answer.meta?.product_id !== STORE_SETUP.productId) return '這組序號不是 Travel Year 的。';
  return accept(code);
}
function accept(code) {
  write({ ...read(), code });
  return '';
}
