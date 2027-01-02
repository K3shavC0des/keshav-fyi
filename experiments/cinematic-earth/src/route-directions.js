import * as THREE from "three";
import { legs, stops, ease } from "./journey.js";
import { arcPoint, unit } from "./geo.js";
import { routeHeight } from "./routes.js";

const northAmerica = new THREE.Vector3().fromArray(unit({ lat: 46, lon: -103 }));
const clamp = value => Math.max(0, Math.min(1, value));
const paths = legs.map((leg, i) => ({
  key: [stops[leg.fromIndex].location, stops[leg.toIndex].location].sort().join(":"),
  points: Array.from({ length: 81 }, (_, n) =>
    new THREE.Vector3().fromArray(arcPoint(leg.from, leg.to, n / 80, routeHeight(leg, i)))),
}));

export function northAmericaStrength(position) {
  const facing = northAmerica.dot(position) / position.length();
  return ease(clamp((facing - 0.5) / (Math.cos(40 * Math.PI / 180) - 0.5)));
}

// Project the same sampled curves used by the tube geometry. Arrowheads have a
// fixed screen size, so the New England close-up cannot make them oversized.
export function routeArrowLayout(camera, snapshot, { width, height, blocked = [] }) {
  const strength = northAmericaStrength(camera.position);
  if (!strength) return [];
  const result = [], seen = new Set();
  const projected = new THREE.Vector3(), delta = new THREE.Vector3(), nearest = new THREE.Vector3();
  const screen = (point) => {
    delta.subVectors(camera.position, point);
    const t = clamp(-point.dot(delta) / delta.lengthSq());
    nearest.copy(point).addScaledVector(delta, t);
    if (nearest.lengthSq() < 1) return null; // Behind Earth, including raised arcs.
    projected.copy(point).project(camera);
    if (projected.z < -1 || projected.z > 1) return null;
    return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2 };
  };
  for (let i = snapshot.legIndex; i >= 0; i--) {
    const route = paths[i];
    if (seen.has(route.key)) continue;
    seen.add(route.key); // Repeated/reversed moves share one line: latest direction wins.
    const fraction = i === snapshot.legIndex ? snapshot.progress : 1;
    const end = Math.min(77, Math.floor(fraction * 80) - 2);
    let best;
    for (let n = 3; n <= end; n++) {
      const point = screen(route.points[n]);
      if (!point || point.x < 18 || point.x > width - 18 || point.y < 90 || point.y > height - 18) continue;
      if (blocked.some(r => point.x > r.x - 12 && point.x < r.x + r.w + 12 && point.y > r.y - 12 && point.y < r.y + r.h + 12)) continue;
      const before = screen(route.points[n - 1]), after = screen(route.points[n + 1]);
      if (!before || !after) continue;
      const length = Math.hypot(after.x - before.x, after.y - before.y);
      if (length < 0.1) continue;
      // Prefer the middle of the visible map, away from labels and endpoints.
      const score = ((point.x / width - 0.5) ** 2 + (point.y / height - 0.43) ** 2);
      if (!best || score < best.score) best = {
        ...point, n, score,
        dx: (after.x - before.x) / length, dy: (after.y - before.y) / length,
      };
    }
    if (!best) continue;
    const {dx, dy} = best;
    const tip = { x: best.x + dx * 6, y: best.y + dy * 6 };
    const tail = { x: best.x - dx * 5, y: best.y - dy * 5 };
    result.push({
      leg: i, sample: best.n, tip, tail,
      opacity: strength * (i === snapshot.legIndex ? 0.98 : 0.75),
      d: `M${tip.x.toFixed(2)},${tip.y.toFixed(2)} L${(tail.x - dy * 4.5).toFixed(2)},${(tail.y + dx * 4.5).toFixed(2)} L${(tail.x + dy * 4.5).toFixed(2)},${(tail.y - dx * 4.5).toFixed(2)} Z`,
    });
  }
  return result;
}

export function createRouteDirections(container) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "route-directions";
  svg.setAttribute("aria-hidden", "true");
  const nodes = legs.map((_, i) => {
    const node = document.createElementNS(svg.namespaceURI, "path");
    node.dataset.leg = i;
    node.toggleAttribute("hidden", true);
    svg.append(node);
    return node;
  });
  container.prepend(svg); // Behind the existing name tags and their leader lines.
  let key = "", width = 1, height = 1, blocked = [];
  return {
    resize() { key = ""; },
    update(camera, snapshot, { visible, phase, toolsOpen }) {
      const show = visible && phase !== "opening" && northAmericaStrength(camera.position) > 0;
      svg.toggleAttribute("hidden", !show);
      if (!show) return;
      const next = `${phase}:${snapshot.chapterIndex ?? "detail"}:${toolsOpen}`;
      if (key !== next) {
        key = next;
        const bounds = container.getBoundingClientRect();
        width = bounds.width; height = bounds.height;
        svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
        blocked = ["header", ".eyebrow", ".earth-panel"].map(selector => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return { x: r.left - bounds.left, y: r.top - bounds.top, w: r.width, h: r.height };
        });
      }
      const layout = routeArrowLayout(camera, snapshot, { width, height, blocked });
      const byLeg = new Map(layout.map(arrow => [arrow.leg, arrow]));
      nodes.forEach((node, i) => {
        const arrow = byLeg.get(i);
        node.toggleAttribute("hidden", !arrow);
        if (!arrow) return;
        node.setAttribute("d", arrow.d);
        node.style.opacity = arrow.opacity;
      });
    },
    dispose() { svg.remove(); },
  };
}
