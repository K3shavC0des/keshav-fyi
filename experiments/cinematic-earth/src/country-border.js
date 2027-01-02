import * as THREE from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import boundary from "./data/canada-us-border.json" with { type: "json" };

// Position directly on the textured triangles, not on an ideal sphere above
// them. This keeps the line aligned with the flag edge even at the close zoom.
function surfacePoint(x, y, geometry) {
  const { widthSegments: width, heightSegments: height } = geometry.parameters;
  const column = Math.min(width - 1, Math.max(0, Math.floor(x)));
  const row = Math.min(height - 1, Math.max(0, Math.floor(y)));
  const fx = x - column, fy = y - row;
  const b = row * (width + 1) + column, a = b + 1;
  const c = b + width + 1, d = c + 1;
  const point = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const add = (index, weight) => point.addScaledVector(vertex.fromBufferAttribute(geometry.attributes.position, index), weight);
  if (fy <= fx) {
    add(a, fx - fy); add(b, 1 - fx); add(d, fy);
  } else {
    add(b, 1 - fy); add(c, fy - fx); add(d, fx);
  }
  return point.multiplyScalar(1.00002); // Tiny depth offset; no floating arc.
}

export function borderPositions(geometry) {
  const { widthSegments: width, heightSegments: height } = geometry.parameters;
  const grid = ([lon, lat]) => [(lon + 180) / 360 * width, (90 - lat) / 180 * height];
  const positions = [];
  for (const segment of boundary.segments) {
    const a = grid(segment[0]), b = grid(segment[1]);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const cuts = [0, 1];
    // Split at triangle edges so straight line chords cannot sink into Earth.
    for (let axis = 0; axis < 2; axis++) {
      if (a[axis] === b[axis]) continue;
      for (let line = Math.floor(Math.min(a[axis], b[axis])) + 1; line < Math.max(a[axis], b[axis]); line++)
        cuts.push((line - a[axis]) / (b[axis] - a[axis]));
    }
    cuts.sort((a, b) => a - b);
    const diagonalCuts = [];
    if (Math.abs(dx - dy) > 1e-12) {
      for (let i = 0; i < cuts.length - 1; i++) {
        const mid = (cuts[i] + cuts[i + 1]) / 2;
        const cell = Math.floor(a[0] + dx * mid) - Math.floor(a[1] + dy * mid);
        const t = (cell - a[0] + a[1]) / (dx - dy);
        if (t > cuts[i] + 1e-10 && t < cuts[i + 1] - 1e-10) diagonalCuts.push(t);
      }
    }
    cuts.push(...diagonalCuts);
    cuts.sort((a, b) => a - b);
    for (let i = 0; i < cuts.length - 1; i++) {
      if (cuts[i + 1] - cuts[i] < 1e-10) continue;
      for (const t of [cuts[i], cuts[i + 1]])
        positions.push(...surfacePoint(a[0] + dx * t, a[1] + dy * t, geometry).toArray());
    }
  }
  return positions;
}

export function createCountryBorder(scene, earthGeometry) {
  const geometry = new LineSegmentsGeometry().setPositions(borderPositions(earthGeometry));
  const group = new THREE.Group();
  group.name = "canada-us-border";
  const materials = [
    new LineMaterial({ color: 0x07131f, linewidth: 3.4, transparent: true, opacity: 0.9, depthWrite: false, alphaToCoverage: true }),
    new LineMaterial({ color: 0xf3d58c, linewidth: 1.8, transparent: true, opacity: 0.98, depthWrite: false, alphaToCoverage: true }),
  ];
  materials.forEach((material, i) => {
    material.worldUnits = false;
    material.toneMapped = false;
    const line = new LineSegments2(geometry, material);
    line.renderOrder = i - 2; // Above the surface, beneath the travel routes.
    group.add(line);
  });
  scene.add(group);
  return {
    dispose() {
      group.removeFromParent();
      geometry.dispose();
      materials.forEach(material => material.dispose());
    },
  };
}
