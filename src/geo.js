// Small sphere-math helpers. Points are unit vectors [x, y, z].
const D = Math.PI / 180;
export const EARTH_KM = 6371;
export const EARTH_ROUND_KM = 40075;

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export const vec = (lon, lat) => {
  const l = lon * D, p = lat * D;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
};
export const lonLat = (v) => [Math.atan2(v[1], v[0]) / D, Math.asin(clamp(v[2], -1, 1)) / D];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1));
export const normalize = (v) => {
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
};

// Great-circle interpolation
export function slerp(a, b, t) {
  const w = angle(a, b);
  const s = Math.sin(w);
  if (s < 1e-6) return normalize([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) + (w > 1 ? 1e-3 : 0)]);
  const k1 = Math.sin((1 - t) * w) / s, k2 = Math.sin(t * w) / s;
  return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
}

// Orthographic camera looking at `center`. Returns a function v -> [x, y, z] in globe units
// (x right, y up, z towards the viewer). Matches d3.geoOrthographic().rotate([-lon, -lat]).
export function camera(center) {
  const [lon, lat] = lonLat(center);
  const l = lon * D, p = lat * D;
  const east = [-Math.sin(l), Math.cos(l), 0];
  const north = [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)];
  return (v) => [dot(v, east), dot(v, north), dot(v, center)];
}
