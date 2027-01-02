import * as THREE from "three";
import { locations } from "./journey.js";
import { unit } from "./geo.js";
function targetGeometry(paused = false) {
  const vertices = [];
  const line = (x1, y1, x2, y2) => vertices.push(x1, y1, 0, x2, y2, 0);
  for (const radius of paused ? [0.033] : [0.014, 0.033]) {
    for (let i = 0; i < 48; i++) {
      if (paused && i % 3 === 2) continue;
      const a = (i * Math.PI) / 24,
        b = ((i + 1) * Math.PI) / 24;
      line(
        radius * Math.cos(a),
        radius * Math.sin(a),
        radius * Math.cos(b),
        radius * Math.sin(b),
      );
    }
  }
  if (paused) {
    line(-0.007, -0.012, -0.007, 0.012);
    line(0.007, -0.012, 0.007, 0.012);
  } else {
    line(-0.043, 0, -0.025, 0);
    line(0.025, 0, 0.043, 0);
    line(0, -0.043, 0, -0.025);
    line(0, 0.025, 0, 0.043);
  }
  return new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
}
export function createArcheryMarkers(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const solid = targetGeometry(),
    dashed = targetGeometry(true);
  const markers = ["cranston", "mississauga"].map((id) => {
    const material = new THREE.LineBasicMaterial({
      color: 0xf2c870,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const marker = new THREE.LineSegments(solid, material);
    const normal = new THREE.Vector3().fromArray(unit(locations[id]));
    marker.position.copy(normal).multiplyScalar(1.04);
    marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    marker.visible = false;
    group.add(marker);
    return marker;
  });
  let previous = "";
  return {
    update({ index }, enabled, visualScale = 1) {
      group.visible = enabled;
      markers.forEach((marker) => marker.scale.setScalar(visualScale));
      if (previous === `${index}:${enabled}`) return;
      previous = `${index}:${enabled}`;
      markers[0].visible = index >= 0;
      markers[0].geometry = index >= 1 ? dashed : solid;
      markers[0].material.opacity =
        index === 0 ? 0.95 : index === 1 ? 0.7 : 0.38;
      markers[1].visible = index >= 2;
      markers[1].material.opacity = index === 2 ? 0.95 : 0.55;
    },
    dispose() {
      scene.remove(group);
      solid.dispose();
      dashed.dispose();
      markers.forEach((m) => m.material.dispose());
    },
  };
}
