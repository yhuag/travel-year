// Reads where and when a photo was taken, from the file itself, on this device.
// Nothing is uploaded: only the first part of each file is read, and only its position and date are kept.

const HEAD = 256 * 1024; // the position sits near the start of a JPEG

// -> { lat, lon, time } | null. time is "YYYY:MM:DD HH:MM:SS" or '' when the photo carries no date.
function readExif(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return null; // not a JPEG
  let p = 2;
  while (p + 4 <= v.byteLength) {
    if (v.getUint8(p) !== 0xff) return null;
    const marker = v.getUint8(p + 1), size = v.getUint16(p + 2);
    if (marker === 0xe1 && v.getUint32(p + 4) === 0x45786966) return readTiff(v, p + 10); // "Exif"
    if (marker === 0xda) return null; // picture data starts: no Exif before it
    p += 2 + size;
  }
  return null;
}

function readTiff(v, base) {
  if (base + 8 > v.byteLength) return null;
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o) => v.getUint16(base + o, le), u32 = (o) => v.getUint32(base + o, le);
  const entries = (dir) => {
    const out = new Map();
    if (!dir || base + dir + 2 > v.byteLength) return out;
    const n = u16(dir);
    for (let i = 0; i < n; i++) {
      const e = dir + 2 + i * 12;
      if (base + e + 12 > v.byteLength) break;
      out.set(u16(e), { type: u16(e + 2), count: u32(e + 4), at: e + 8 });
    }
    return out;
  };
  const text = (e) => {
    if (!e) return '';
    const from = e.count > 4 ? u32(e.at) : e.at;
    if (base + from + e.count > v.byteLength) return '';
    let s = '';
    for (let i = 0; i < e.count; i++) { const c = v.getUint8(base + from + i); if (c) s += String.fromCharCode(c); }
    return s;
  };
  const degrees = (e) => {
    if (!e || e.count !== 3) return null;
    const from = u32(e.at);
    if (base + from + 24 > v.byteLength) return null;
    const part = (i) => { const d = u32(from + i * 8 + 4); return d ? u32(from + i * 8) / d : 0; };
    return part(0) + part(1) / 60 + part(2) / 3600;
  };
  const main = entries(u32(4));
  const gpsAt = main.get(0x8825), exifAt = main.get(0x8769);
  if (!gpsAt) return null;
  const gps = entries(u32(gpsAt.at));
  let lat = degrees(gps.get(2)), lon = degrees(gps.get(4));
  if (lat === null || lon === null || (lat === 0 && lon === 0)) return null;
  if (text(gps.get(1)).startsWith('S')) lat = -lat;
  if (text(gps.get(3)).startsWith('W')) lon = -lon;
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const exif = exifAt ? entries(u32(exifAt.at)) : new Map();
  return { lat, lon, time: text(exif.get(0x9003)) || text(main.get(0x0132)) };
}

// files -> { places: [{lat, lon, time}] oldest first, total, located }
export async function readPlaces(files) {
  const places = [];
  for (const file of files) {
    try {
      const found = readExif(await file.slice(0, HEAD).arrayBuffer());
      if (found) places.push({ ...found, time: found.time || stamp(file.lastModified) });
    } catch { /* an unreadable file is skipped */ }
  }
  places.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
  return { places, total: files.length, located: places.length };
}

function stamp(ms) {
  const d = new Date(ms), two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}:${two(d.getMonth() + 1)}:${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
