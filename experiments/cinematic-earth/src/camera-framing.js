import { locations, stopIndex, DURATION, snapshotAt, ease } from "./journey.js";
import { storyAt, STORY_DURATION, finalViewCities } from "./story.js";
import { unit, greatCircle, angularDistance } from "./geo.js";

export const corridorCities = [
  "atlanta",
  "cranston",
  "franklin",
  "mississauga",
  "kingston",
];
export const corridorDirection = unit({ lat: 39.5, lon: -78 });
export const OVERVIEW_FOV = 38;
// Give portrait phones the same regional lens as laptops; fit distance handles
// their narrower field of view, including browser-bar height changes.
export function regionalFov() {
  return 18;
}
export const newEnglandDirection = unit({ lat: 41.94, lon: -71.42 });
const franklinLeg = stopIndex("franklin-2024") - 1;
const kingstonLeg = stopIndex("kingston-2026") - 1;
const finalLocations = finalViewCities.map(id => locations[id]);
export const finalViewDirection = unit({
  lat: (Math.min(...finalLocations.map(p => p.lat)) + Math.max(...finalLocations.map(p => p.lat))) / 2,
  lon: (Math.min(...finalLocations.map(p => p.lon)) + Math.max(...finalLocations.map(p => p.lon))) / 2,
});
const continentDirection = unit({ lat: 46, lon: -103 });
const clamp = (value) => Math.max(0, Math.min(value, 1));
const degrees = (value) => (value * 180) / Math.PI;
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const east = (() => {
  const v = cross([0, 1, 0], corridorDirection);
  return v.map((n) => n / Math.hypot(...v));
})();
const north = cross(corridorDirection, east);
const projectedCities = corridorCities.map((id) => {
  const point = unit(locations[id]).map((value) => value * 1.025);
  return {
    x: dot(point, east),
    y: dot(point, north),
    z: dot(point, corridorDirection),
  };
});

export function newEnglandDistance(aspect, fov = regionalFov()) {
  const localEast = cross([0, 1, 0], newEnglandDirection);
  const length = Math.hypot(...localEast);
  const east = localEast.map(value => value / length);
  const north = cross(newEnglandDirection, east);
  const tanY = Math.tan((fov * Math.PI) / 360), tanX = tanY * aspect;
  return Math.max(1.065, ...["cranston", "franklin"].flatMap(id => {
    const point = unit(locations[id]).map(value => value * 1.025);
    return [
      dot(point, newEnglandDirection) + Math.abs(dot(point, east)) / (tanX * 0.55),
      dot(point, newEnglandDirection) + Math.abs(dot(point, north)) / (tanY * 0.32),
    ];
  })) + 0.008;
}

export function finalViewDistance(aspect, fov = regionalFov()) {
  const e = cross([0,1,0], finalViewDirection), length = Math.hypot(...e);
  const east = e.map(value => value / length), north = cross(finalViewDirection, east);
  const tanY = Math.tan(fov * Math.PI / 360), tanX = tanY * aspect;
  return Math.max(1.35, ...finalLocations.flatMap(location => {
    const point = unit(location).map(value => value * 1.025);
    return [
      dot(point,finalViewDirection) + Math.abs(dot(point,east)) / (tanX * 0.52),
      dot(point,finalViewDirection) + Math.abs(dot(point,north)) / (tanY * 0.33),
    ];
  })) + 0.06;
}

function firstNorthAmerica(sample, duration) {
  let previous = 0;
  for (let t = 0; t <= duration; t += 20) {
    if (
      degrees(angularDistance(sample(t).direction, corridorDirection)) <= 18
    ) {
      let low = previous,
        high = t;
      for (let i = 0; i < 30; i++) {
        const mid = (low + high) / 2;
        if (
          degrees(angularDistance(sample(mid).direction, corridorDirection)) >
          18
        )
          low = mid;
        else high = mid;
      }
      return high;
    }
    previous = t;
  }
  return duration;
}
export const firstNorthAmericaAt = {
  intro: firstNorthAmerica(storyAt, STORY_DURATION),
  detail: firstNorthAmerica(snapshotAt, DURATION),
};

export function corridorDistance(aspect, fov = regionalFov(aspect)) {
  const tanY = Math.tan((fov * Math.PI) / 360),
    tanX = tanY * aspect;
  const horizontalRoom = aspect < 1 ? 0.75 : 0.5;
  return (
    Math.max(
      1.45,
      ...projectedCities.flatMap((point) => [
        point.z + Math.abs(point.x) / (tanX * horizontalRoom),
        point.z + Math.abs(point.y) / (tanY * 0.45),
      ]),
    ) + 0.08
  );
}

export function cameraFramingAt(
  snapshot,
  { mode, time, aspect, overviewDistance, worldDistance, skipContext = false },
) {
  const proximity =
    1 -
    ease(
      clamp(
        (degrees(angularDistance(snapshot.direction, corridorDirection)) - 18) /
          26,
      ),
    );
  const first = firstNorthAmericaAt[mode];
  const ready = skipContext ? 1 : ease(clamp((time - first - 900) / 1400));
  const context = skipContext
    ? 0
    : proximity * ease(clamp((time - first + 800) / 800)) * (1 - ready);
  const focus = proximity * ready;
  let direction = greatCircle(
    greatCircle(snapshot.direction, continentDirection, context),
    corridorDirection,
    focus,
  );
  const broadDistance =
    worldDistance + (overviewDistance - worldDistance) * context;
  let distance =
    broadDistance + (corridorDistance(aspect) - broadDistance) * focus;
  const fov = OVERVIEW_FOV + (regionalFov(aspect) - OVERVIEW_FOV) * focus;
  // Arriving in Franklin warrants a local comparison with nearby Cranston.
  // Finish with enough room for all four Ontario/New England reference cities.
  const local = focus * (snapshot.legIndex === franklinLeg
    ? ease(clamp((snapshot.progress - 0.25) / 0.75))
    : snapshot.legIndex === kingstonLeg
      ? 1
      : 0);
  direction = greatCircle(direction, newEnglandDirection, local);
  distance += (newEnglandDistance(aspect, fov) - distance) * local;
  const finalBlend = snapshot.legIndex === kingstonLeg
    ? focus * (mode === "intro"
      ? ease(clamp(snapshot.chapterProgress / 0.65))
      : snapshot.progress)
    : 0;
  direction = greatCircle(direction, finalViewDirection, finalBlend);
  distance += (finalViewDistance(aspect,fov) - distance) * finalBlend;
  return {
    direction,
    distance,
    fov,
    focus,
    context,
    local,
    finalBlend,
    verticalOffset: -0.03 + (aspect < 1 ? 0.11 : 0) * finalBlend,
    kind:
      finalBlend > 0.99
        ? "destination-region"
        : finalBlend > 0.01
          ? "destination-transition"
        : local > 0.99
        ? "new-england"
        : local > 0.01
          ? "new-england-transition"
          : focus > 0.99
        ? "corridor"
        : context > 0.99
          ? "north-america"
          : focus > 0.01
            ? "regional-transition"
            : "world",
    visualScale: Math.min(
      1,
      Math.max(
        0.001,
        ((distance - 1.025) / (overviewDistance - 1.025)) *
          (Math.tan((fov * Math.PI) / 360) /
            Math.tan((OVERVIEW_FOV * Math.PI) / 360)),
      ),
    ),
  };
}
