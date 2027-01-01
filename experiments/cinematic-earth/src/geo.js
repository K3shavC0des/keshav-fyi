// Spherical coordinates match Three.js SphereGeometry's equirectangular texture UVs.
const dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0);
const normalize = (a) => {
  const n = Math.hypot(...a);
  return a.map((v) => v / n);
};
export function unit({ lat, lon }) {
  const p = (lat * Math.PI) / 180,
    l = (lon * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(l), Math.sin(p), -Math.cos(p) * Math.sin(l)];
}
export function greatCircle(a, b, t) {
  if (t <= 0) return [...a];
  if (t >= 1) return [...b];
  const d = Math.max(-1, Math.min(1, dot(a, b)));
  if (d > 0.999999) return normalize(a.map((v, i) => v + (b[i] - v) * t));
  let perpendicular = b.map((v, i) => v - a[i] * d);
  if (Math.hypot(...perpendicular) < 1e-8) {
    const reference = Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    const projection = dot(reference, a);
    perpendicular = reference.map((v, i) => v - projection * a[i]);
  }
  perpendicular = normalize(perpendicular);
  const angle = Math.acos(d) * t;
  return normalize(
    a.map((v, i) => v * Math.cos(angle) + perpendicular[i] * Math.sin(angle)),
  );
}
export function arcPoint(a, b, t, height = 0.16) {
  const r = 1.02 + height * Math.sin(Math.PI * t);
  return greatCircle(a, b, t).map((v) => v * r);
}
export function angularDistance(a, b) {
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
}
