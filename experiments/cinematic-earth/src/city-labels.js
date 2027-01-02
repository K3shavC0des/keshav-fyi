import * as THREE from "three";
import { locations, stops } from "./journey.js";
import { unit } from "./geo.js";
import { finalViewCities } from "./story.js";

export function createCityLabels(container) {
  const svgNS = "http://www.w3.org/2000/svg";
  const leaders = document.createElementNS(svgNS, "svg");
  container.append(leaders);
  const nodes = Object.entries(locations).map(([id, location]) => {
    const label = document.createElement("span");
    label.className = "city-label";
    label.dataset.city = id;
    const year = document.createElement("small"),
      name = document.createElement("span"),
      country = document.createElement("small");
    year.className = "city-year";
    const firstStop = stops.find(stop => stop.location === id);
    year.textContent = firstStop.yearLabel ?? firstStop.dateLabel;
    name.textContent = location.name;
    country.textContent = location.country;
    label.append(year, name, country);
    const line = document.createElementNS(svgNS, "path");
    line.dataset.city = id;
    leaders.append(line);
    container.append(label);
    return {
      id,
      label,
      line,
      normal: new THREE.Vector3().fromArray(unit(location)),
      point: new THREE.Vector3(),
    };
  });
  let width = 1,
    height = 1,
    lastPhase = "",
    blocked = [];
  const overlap = (a, b) =>
    a.x < b.x + b.w + 5 &&
    a.x + a.w + 5 > b.x &&
    a.y < b.y + b.h + 5 &&
    a.y + a.h + 5 > b.y;
  function measure(phase) {
    lastPhase = phase;
    const stage = container.getBoundingClientRect();
    width = stage.width;
    height = stage.height;
    leaders.setAttribute("viewBox", `0 0 ${width} ${height}`);
    blocked = [
      document.querySelector("header"),
      document.querySelector(".eyebrow"),
      document.querySelector(".earth-panel"),
    ].map((element) => {
      const r = element.getBoundingClientRect();
      return {
        x: r.left - stage.left,
        y: r.top - stage.top,
        w: r.width,
        h: r.height,
      };
    });
    for (const node of nodes) {
      node.width = Math.ceil(node.label.offsetWidth || 112);
      node.height = Math.ceil(node.label.offsetHeight || 48);
    }
  }
  return {
    resize() {
      lastPhase = "";
    },
    update(camera, states, { phase, visible }) {
      if (!visible || phase === "opening") {
        container.hidden = true;
        return;
      }
      container.hidden = false;
      if (!lastPhase || phase !== lastPhase) measure(phase);
      const occupied = [...blocked];
      const compact = new Map();
      if (phase === "explore" && width <= 375 && height <= 650 &&
          finalViewCities.every(id => states.find(s => s.id === id)?.visited)) {
        const w = nodes[0].width, h = nodes[0].height;
        const top = Math.max(90, blocked[0].y + blocked[0].h + 12, blocked[1].y + blocked[1].h + 12);
        const bottom = blocked[2].y - 12;
        if (bottom - top >= h * 2 + 8) {
          for (const [id, column, row] of [["kingston",0,0],["mississauga",0,1],["franklin",1,0],["cranston",1,1]])
            compact.set(id,{x:column ? width-w-8 : 8,y:row ? bottom-h : top,w,h});
        }
      }
      const priority = node => {
        const state = states.find(s => s.id === node.id);
        return state?.destination ? 3 : state?.approaching ? 2 : state?.active ? 1 : 0;
      };
      const ordered = [...nodes].sort(
        (a, b) => priority(b) - priority(a),
      );
      for (const node of ordered) {
        const state = states.find((s) => s.id === node.id);
        const front = node.normal.dot(camera.position) > 1.05;
        node.point.copy(node.normal).multiplyScalar(1.025).project(camera);
        const x = ((node.point.x + 1) * width) / 2,
          y = ((1 - node.point.y) * height) / 2;
        let placement;
        if (
          visible &&
          phase !== "opening" &&
          state?.labelOpacity > 0 &&
          front &&
          x > 4 &&
          x < width - 4 &&
          y > 4 &&
          y < height - 4
        ) {
          placement = compact.get(node.id);
          // The short New England/Canada distances need leader lines and
          // separated labels. Never paint labels through Earth or over controls.
          for (const offset of [-16, -58, 26, -100, 68, -142, 110]) {
            if (placement) break;
            for (const side of [1, -1]) {
              const candidate = {
                x: Math.max(
                  8,
                  Math.min(
                    x + (side === 1 ? 14 : -node.width - 14),
                    width - node.width - 8,
                  ),
                ),
                y: Math.max(
                  90,
                  Math.min(y + offset, height - node.height - 12),
                ),
                w: node.width,
                h: node.height,
              };
              if (!occupied.some((r) => overlap(candidate, r))) {
                placement = candidate;
                break;
              }
            }
            if (placement) break;
          }
          // On a short/narrow screen, the nearest slots can all be occupied.
          // Keep the four final names readable in the nearest remaining space.
          if (!placement && phase === "explore" && finalViewCities.includes(node.id)) {
            let score = Infinity;
            for (let cy = 90; cy <= height - node.height - 12; cy += 16) {
              for (let cx = 8; cx <= width - node.width - 8; cx += 16) {
                const candidate = { x: cx, y: cy, w: node.width, h: node.height };
                if (occupied.some(r => overlap(candidate,r))) continue;
                const distance = (cx + node.width / 2 - x) ** 2 + (cy + node.height / 2 - y) ** 2;
                if (distance < score) { score = distance; placement = candidate; }
              }
            }
          }
        }
        node.label.hidden = !placement;
        node.line.style.display = placement ? "" : "none";
        node.label.dataset.destination = String(Boolean(state?.destination));
        node.label.dataset.approaching = String(Boolean(state?.approaching));
        if (!placement) continue;
        occupied.push(placement);
        node.label.style.transform = `translate(${Math.round(placement.x)}px,${Math.round(placement.y)}px)`;
        node.label.style.opacity = String(state.labelOpacity);
        node.line.style.opacity = String(state.labelOpacity * 0.55);
        const endX = Math.max(
          placement.x,
          Math.min(x, placement.x + placement.w),
        );
        const endY = placement.y + placement.h / 2;
        node.line.setAttribute(
          "d",
          `M${x.toFixed(1)},${y.toFixed(1)} L${endX.toFixed(1)},${endY.toFixed(1)}`,
        );
      }
    },
    dispose() {
      container.replaceChildren();
    },
  };
}
