import * as THREE from "three";
import { locations, stops, legs } from "./journey.js";
import { unit, arcPoint, angularDistance } from "./geo.js";
import { cityIds } from "./marker-state.js";
import { corridorCities } from "./camera-framing.js";
export const CITY_COLOR = 0x4b5320; // Dark olive army green; visual palette choice.
export const routeHeight = (leg, i) =>
  angularDistance(leg.from, leg.to) > 1 ? 0.16 + (i % 3) * 0.012 : 0.04;
export function createRoutes(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const resources = [];
  const thickness = { value: 1 };
  const routes = legs.map((leg, i) => {
    const height = routeHeight(leg, i);
    class Path extends THREE.Curve {
      getPoint(t, target = new THREE.Vector3()) {
        return target.fromArray(arcPoint(leg.from, leg.to, t, height));
      }
    }
    const path = new Path();
    const geometry = new THREE.TubeGeometry(path, 80, 0.0042, 4, false);
    const centers = new Float32Array(geometry.attributes.position.count * 3);
    for (let ring = 0; ring <= 80; ring++) {
      const center = path.getPoint(ring / 80);
      for (let side = 0; side <= 4; side++)
        center.toArray(centers, (ring * 5 + side) * 3);
    }
    geometry.setAttribute("routeCenter", new THREE.BufferAttribute(centers, 3));
    const material = new THREE.MeshBasicMaterial({
      color: 0x82ceff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRouteThickness = thickness;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 routeCenter;\nuniform float uRouteThickness;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ntransformed = routeCenter + (transformed - routeCenter) * uRouteThickness;",
        );
    };
    material.customProgramCacheKey = () => "route-thickness-v1";
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    resources.push(geometry, material);
    const regional = [stops[leg.fromIndex], stops[leg.toIndex]].every((stop) =>
      corridorCities.includes(stop.location),
    );
    return { mesh, height, regional, count: geometry.index.count };
  });
  const dotGeometry = new THREE.SphereGeometry(0.012, 8, 6);
  const dotMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const markers = new THREE.InstancedMesh(
    dotGeometry,
    dotMaterial,
    cityIds.length,
  );
  const matrix = new THREE.Matrix4();
  markers.frustumCulled = false;
  cityIds.forEach((id, i) => {
    const point = new THREE.Vector3()
      .fromArray(unit(locations[id]))
      .multiplyScalar(1.025);
    markers.setMatrixAt(i, matrix.makeTranslation(point));
  });
  group.add(markers);
  resources.push(dotGeometry, dotMaterial);
  const cursorGeometry = new THREE.SphereGeometry(0.018, 10, 8);
  const cursorMaterial = new THREE.MeshBasicMaterial({ color: CITY_COLOR });
  const cursor = new THREE.Mesh(cursorGeometry, cursorMaterial);
  group.add(cursor);
  resources.push(cursorGeometry, cursorMaterial);
  let lastIndex = -1;
  return {
    setVisible(visible) {
      group.visible = visible;
    },
    update(
      snapshot,
      {
        showBeacon = true,
        quiet = false,
        cities,
        visualScale = 1,
        regionalFocus = 0,
      } = {},
    ) {
      thickness.value = visualScale;
      cursor.scale.setScalar(visualScale);
      cursor.visible = showBeacon;
      const { legIndex, progress, index } = snapshot;
      routes.forEach(({ mesh, count, regional }, i) => {
        mesh.visible = i <= legIndex && (i < legIndex || progress > 0);
        const fraction = i < legIndex ? 1 : progress;
        mesh.geometry.setDrawRange(0, Math.floor(80 * fraction) * (count / 80));
        mesh.material.opacity =
          i === legIndex ? 0.96 : quiet ? 0.48 : 0.6;
        // Keep the India arrival connection readable in the regional close-up.
        if (!regional && i !== legIndex)
          mesh.material.opacity *= 1 - regionalFocus * 0.25;
      });
      const leg = legs[legIndex];
      cursor.position.fromArray(
        arcPoint(leg.from, leg.to, progress, routes[legIndex].height),
      );
      if (cities) {
        cities.forEach((city, i) => {
          const point = new THREE.Vector3()
            .fromArray(unit(locations[city.id]))
            .multiplyScalar(1.025);
          matrix
            .makeScale(
              city.scale * visualScale,
              city.scale * visualScale,
              city.scale * visualScale,
            )
            .setPosition(point);
          markers.setMatrixAt(i, matrix);
          markers.setColorAt(
            i,
            new THREE.Color(CITY_COLOR),
          );
        });
        markers.instanceMatrix.needsUpdate = true;
        markers.instanceColor.needsUpdate = true;
      } else if (index !== lastIndex) {
        cityIds.forEach((id, i) =>
          markers.setColorAt(
            i,
            new THREE.Color(CITY_COLOR),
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
