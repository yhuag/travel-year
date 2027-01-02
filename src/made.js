// A short link to a trip we drew for someone from their own public post: ?t=k3x carries only a code, and the trip
// itself is looked up in made.json, a list published with the site. Nothing is asked of a server, and nothing about
// the visitor is sent anywhere. The code is swapped for the trip before the rest of the page reads the address.
const q = new URLSearchParams(location.search);
const code = q.get('t') || '';
if (/^[a-z0-9]{2,6}$/.test(code)) {
  try {
    const root = location.pathname.replace(/(?:en|zh)\/$/, '');
    const list = await (await fetch(`${root}made.json`, { cache: 'no-cache' })).json();
    const go = list[code];
    q.delete('t');
    if (typeof go === 'string' && /^[-\d._~g]+$/.test(go)) q.set('go', go);
    history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`);
  } catch { /* offline or no such list: the page opens as for any newcomer */ }
}
