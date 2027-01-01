import * as THREE from "three";
import { locations, stops, legs } from "./journey.js";
import { unit, arcPoint, angularDistance } from "./geo.js";
export function createRoutes(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const resources = [];
  const routes = legs.map((leg, i) => {
    const height =
      angularDistance(leg.from, leg.to) > 1 ? 0.16 + (i % 3) * 0.012 : 0.04;
    class Path extends THREE.Curve {
      getPoint(t, target = new THREE.Vector3()) {
        return target.fromArray(arcPoint(leg.from, leg.to, t, height));
      }
    }
    const geometry = new THREE.TubeGeometry(new Path(), 80, 0.0022, 4, false);
    const material = new THREE.MeshBasicMaterial({
      color: 0x8fcaff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    resources.push(geometry, material);
    return { mesh, height, count: geometry.index.count };
  });
  const cityIds = Object.keys(locations).filter(
    (id) => locations[id].kind === "city",
  );
  const dotGeometry = new THREE.SphereGeometry(0.012, 8, 6);
  const dotMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const markers = new THREE.InstancedMesh(
    dotGeometry,
    dotMaterial,
    cityIds.length,
  );
  const matrix = new THREE.Matrix4();
  cityIds.forEach((id, i) => {
    const point = new THREE.Vector3()
      .fromArray(unit(locations[id]))
      .multiplyScalar(1.025);
    markers.setMatrixAt(i, matrix.makeTranslation(point));
  });
  group.add(markers);
  resources.push(dotGeometry, dotMaterial);
  const cursorGeometry = new THREE.SphereGeometry(0.018, 10, 8);
  const cursorMaterial = new THREE.MeshBasicMaterial({ color: 0xcbe7ff });
  const cursor = new THREE.Mesh(cursorGeometry, cursorMaterial);
  group.add(cursor);
  resources.push(cursorGeometry, cursorMaterial);
  let lastIndex = -1;
  return {
    setVisible(visible) {
      group.visible = visible;
    },
    update(snapshot, { showBeacon = true, quiet = false } = {}) {
      cursor.visible = showBeacon;
      const { legIndex, progress, index } = snapshot;
      routes.forEach(({ mesh, count }, i) => {
        mesh.visible = i <= legIndex && (i < legIndex || progress > 0);
        const fraction = i < legIndex ? 1 : progress;
        mesh.geometry.setDrawRange(0, Math.floor(80 * fraction) * (count / 80));
        mesh.material.opacity =
          i === legIndex ? (quiet ? 0.55 : 0.85) : quiet ? 0.14 : 0.28;
      });
      const leg = legs[legIndex];
      cursor.position.fromArray(
        arcPoint(leg.from, leg.to, progress, routes[legIndex].height),
      );
      if (index !== lastIndex) {
        cityIds.forEach((id, i) =>
          markers.setColorAt(
            i,
            new THREE.Color(id === stops[index].location ? 0xcbe7ff : 0x9ac8ff),
          ),
        );
        markers.instanceColor.needsUpdate = true;
        lastIndex = index;
      }
    },
    dispose() {
      scene.remove(group);
      markers.dispose();
      resources.forEach((r) => r.dispose());
    },
  };
}
