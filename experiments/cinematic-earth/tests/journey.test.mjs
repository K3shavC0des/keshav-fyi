import test from "node:test";
import assert from "node:assert/strict";
import {
  locations,
  stops,
  legs,
  DURATION,
  snapshotAt,
  arrivalTime,
  stopIndex,
} from "../src/journey.js";
import { unit, greatCircle, arcPoint, angularDistance } from "../src/geo.js";
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test("Canada–USA border follows the textured surface and retains a modest screen-pixel width", async () => {
  const THREE = await import("three");
  const { borderPositions, createCountryBorder } = await import("../src/country-border.js");
  const geometry = new THREE.SphereGeometry(1,64,40);
  const mesh = new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld(true);
  const positions = borderPositions(geometry);
  assert(positions.length>89*6);
  assert(positions.every(Number.isFinite));
  const ray = new THREE.Raycaster();
  for(let i=0;i<positions.length;i+=33) {
    const point=new THREE.Vector3().fromArray(positions,i);
    assert(point.length()>0.995 && point.length()<1.001);
    const direction=point.clone().normalize();
    ray.set(direction.clone().multiplyScalar(2),direction.clone().negate());
    const hit=ray.intersectObject(mesh)[0];
    assert(hit && point.distanceTo(hit.point)<0.0001,"The border must sit on the flag surface instead of floating over it");
  }
  const scene=new THREE.Scene(),border=createCountryBorder(scene,geometry);
  assert.equal(scene.children[0].children.length,2);
  const [edge,line]=scene.children[0].children;
  assert(edge.material.linewidth>line.material.linewidth);
  assert(line.material.linewidth>=1.5 && line.material.linewidth<=2.5);
  assert(!line.material.worldUnits);
  assert(line.material.depthTest);
  border.dispose();
  assert.equal(scene.children.length,0);
  geometry.dispose();mesh.material.dispose();
});

test("arrival labels fade in before the route finishes without advancing dots or visits", async () => {
  const { markerStateAt, LABEL_APPROACH_MS } = await import("../src/marker-state.js");
  for (const mode of ["intro", "detail"]) {
    let arrival = arrivalTime(stopIndex("mississauga-2021"));
    if (mode === "intro") {
      let low = 0, high = 24000;
      for (let n=0;n<40;n++) {
        const mid=(low+high)/2;
        if(markerStateAt(mid).find(city=>city.id==="mississauga").visited) high=mid;
        else low=mid;
      }
      arrival=high;
    }
    const city = time => markerStateAt(time,{mode}).find(city=>city.id==="mississauga");
    assert.equal(city(arrival-LABEL_APPROACH_MS-10).labelOpacity,0);
    const middle=city(arrival-850), ready=city(arrival-500);
    assert(middle.labelOpacity>0 && middle.labelOpacity<1);
    assert.equal(ready.labelOpacity,1);
    assert(ready.approaching);
    assert(!ready.visited);
    assert.equal(ready.scale,0);
    assert.equal(city(arrival+1).labelOpacity,1);
    assert(city(arrival+1).visited);
    assert.equal(city(arrival-LABEL_APPROACH_MS-10).labelOpacity,0,"Reverse seeking reconstructs the fade");
  }
});

test("route arrowheads follow travel direction only on the camera's North American side", async () => {
  const THREE = await import("three");
  const { routeArrowLayout } = await import("../src/route-directions.js");
  const { routeHeight } = await import("../src/routes.js");
  const camera = new THREE.PerspectiveCamera(18, 390/844, 0.005, 50);
  const face = location => {
    camera.position.fromArray(unit(location)).multiplyScalar(2.82);
    camera.lookAt(0,0,0); camera.updateMatrixWorld(true);
  };
  face({lat:39.5,lon:-78});
  const snapshot=snapshotAt(DURATION);
  const arrows=routeArrowLayout(camera,snapshot,{width:390,height:844});
  assert(arrows.length>0);
  const seen=new Set();
  for(const arrow of arrows) {
    const leg=legs[arrow.leg],key=[stops[leg.fromIndex].location,stops[leg.toIndex].location].sort().join(":");
    assert(!seen.has(key),"A repeatedly traversed line must not display conflicting directions");
    seen.add(key);
    const project=n=>new THREE.Vector3().fromArray(arcPoint(leg.from,leg.to,n/80,routeHeight(leg,arrow.leg))).project(camera);
    const a=project(arrow.sample-1),b=project(arrow.sample+1);
    const dx=(b.x-a.x)*390/2,dy=-(b.y-a.y)*844/2;
    assert((arrow.tip.x-arrow.tail.x)*dx+(arrow.tip.y-arrow.tail.y)*dy>0,"Arrowhead must point toward the next destination");
  }
  const arrivalLeg=legs[stopIndex("mississauga-2021")-1];
  const early=snapshotAt(arrivalLeg.start+arrivalLeg.travel*0.5);
  for(const arrow of routeArrowLayout(camera,early,{width:390,height:844})) {
    assert(arrow.leg<=early.legIndex);
    if(arrow.leg===early.legIndex) assert(arrow.sample/80<early.progress);
  }
  face(locations.pune);
  assert.deepEqual(routeArrowLayout(camera,snapshot,{width:390,height:844}),[]);
  face({lat:43,lon:-77});
  assert(routeArrowLayout(camera,snapshot,{width:390,height:844}).length>0,"Manual camera orientation must control visibility independently of playback history");
});

test("India-to-Canada connection remains readable through regional focus and later stops", async () => {
  const THREE = await import("three");
  const { createRoutes } = await import("../src/routes.js");
  const scene = new THREE.Scene();
  const routes = createRoutes(scene);
  const indiaToCanada = scene.children[0].children[stopIndex("mississauga-2021") - 1];
  routes.update(snapshotAt(arrivalTime(stopIndex("mississauga-2021"))), { quiet: true, regionalFocus: 1 });
  assert(indiaToCanada.visible);
  assert(indiaToCanada.material.opacity > 0.8);
  routes.update(snapshotAt(DURATION), { quiet: true, regionalFocus: 1 });
  assert(indiaToCanada.visible);
  assert(indiaToCanada.material.opacity >= 0.35);
  assert(indiaToCanada.geometry.drawRange.count > 0);
  routes.dispose();
});

test("relocation ordering preserves early returns and both 2018 moves", () => {
  assert.deepEqual(
    stops.map((s) => `${s.year ?? "relative-age"}:${s.location}`),
    [
      "2008:patna",
      "relative-age:pune",
      "2009:atlanta",
      "2010:pune",
      "2010:atlanta",
      "2012:pune",
      "2014:cranston",
      "2018:atlanta",
      "2018:cranston",
      "2020:pune",
      "2021:mississauga",
      "2024:franklin",
      "2026:kingston",
    ],
  );
  assert.equal(new Set(stops.map((s) => s.id)).size, stops.length);
  for (const stop of stops.slice(2, 6))
    assert.equal(stop.datePrecision, "approximate-year");
  assert.equal(locations.patna.kind, "city");
  assert.equal(stops[0].note, "Born in Patna, Bihar.");
  assert.equal(stops.at(-1).note, "Choosing Queen’s University.");
  assert.equal(stops[1].id, "pune-infancy");
  assert.equal(stops[1].year, null, "The first Pune journey has no confirmed calendar year");
  assert.equal(stops[1].datePrecision, "relative-age");
  assert.equal(stops[1].yearLabel, "After birth");
  assert(distance(legs[0].from, unit(locations.patna)) < 1e-10);
  assert(distance(legs[0].to, unit(locations.pune)) < 1e-10);
  assert(distance(legs[1].from, unit(locations.pune)) < 1e-10);
  assert(distance(legs[1].to, unit(locations.atlanta)) < 1e-10);
});

test("each arrival selects its exact stop and route endpoint; backward seek is deterministic", () => {
  stops.forEach((stop, i) => {
    const snapshot = snapshotAt(arrivalTime(i));
    assert.equal(snapshot.index, i);
    assert(
      distance(snapshot.direction, unit(locations[stop.location])) < 1e-10,
    );
  });
  const late = snapshotAt(DURATION * 0.91);
  snapshotAt(100);
  assert.deepEqual(snapshotAt(DURATION * 0.91), late);
  assert.equal(snapshotAt(-100).index, 0);
  assert.equal(snapshotAt(Infinity).index, stops.length - 1);
  assert.equal(snapshotAt(DURATION).complete, true);
});

test("all path endpoints align with markers and raised arcs stay outside Earth", () => {
  for (const leg of legs) {
    assert(
      distance(
        arcPoint(leg.from, leg.to, 0),
        leg.from.map((v) => v * 1.02),
      ) < 1e-10,
    );
    assert(
      distance(
        arcPoint(leg.from, leg.to, 1),
        leg.to.map((v) => v * 1.02),
      ) < 1e-10,
    );
    for (let i = 0; i <= 80; i++)
      assert(Math.hypot(...arcPoint(leg.from, leg.to, i / 80)) >= 1.02 - 1e-10);
  }
});

test("great circles handle seam crossings, coincident and antipodal points without NaN or detours", () => {
  const a = unit({ lat: 0, lon: 179 }),
    b = unit({ lat: 0, lon: -179 });
  assert(angularDistance(a, b) < 0.04);
  assert(greatCircle(a, b, 0.5)[0] < -0.999);
  for (const [from, to] of [
    [a, a],
    [
      [1, 0, 0],
      [-1, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, -1, 0],
    ],
    [[1, 0, 0], unit({ lat: 0.000001, lon: 179.999999 })],
  ]) {
    let previous = from;
    for (let i = 0; i <= 100; i++) {
      const point = greatCircle(from, to, i / 100);
      assert(point.every(Number.isFinite));
      assert(Math.abs(Math.hypot(...point) - 1) < 1e-9);
      assert(distance(point, previous) < 0.04);
      previous = point;
    }
    assert(distance(previous, to) < 1e-9);
  }
});

test("route timing holds at stops, advances monotonically and finishes in Kingston", () => {
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];
    assert(leg.arrival > leg.start);
    assert(leg.end > leg.arrival);
    assert.equal(snapshotAt((leg.arrival + leg.end) / 2).index, i + 1);
    let p = -1;
    for (let t = leg.start; t < leg.arrival; t += 20) {
      const next = snapshotAt(t).progress;
      assert(next >= p);
      p = next;
    }
  }
  assert.equal(snapshotAt(DURATION).index, stops.length - 1);
});

test("short introduction has eight continuous chapter views and reaches every relocation", async () => {
  const { chapters, STORY_DURATION, OPENING_DURATION, storyAt } =
    await import("../src/story.js");
  assert.equal(chapters.length, 8);
  assert.equal(STORY_DURATION, 24000);
  assert.equal(OPENING_DURATION, 2400);
  assert.equal(
    chapters.reduce((sum, c) => sum + c.duration, OPENING_DURATION),
    STORY_DURATION,
  );
  assert.equal(storyAt(OPENING_DURATION - 1).opening, true);
  assert.equal(storyAt(OPENING_DURATION).opening, false);
  const seen = new Set();
  for (let t = 0; t <= STORY_DURATION; t += 40) {
    const s = storyAt(t);
    seen.add(s.index);
    assert(s.direction.every(Number.isFinite));
    assert(Math.abs(Math.hypot(...s.direction) - 1) < 1e-9);
  }
  assert.deepEqual(
    [...seen],
    Array.from({ length: stops.length }, (_, i) => i),
  );
  let boundary = OPENING_DURATION;
  for (const c of chapters.slice(0, -1)) {
    boundary += c.duration;
    assert(
      distance(
        storyAt(boundary - 0.001).direction,
        storyAt(boundary + 0.001).direction,
      ) < 1e-7,
    );
  }
  assert.equal(storyAt(STORY_DURATION).chapter.id, "choosing-queens");
  assert.equal(storyAt(STORY_DURATION).index, stops.length - 1);
  assert(
    distance(storyAt(STORY_DURATION).direction, unit(locations.kingston)) <
      1e-9,
  );
  assert.equal(storyAt(STORY_DURATION).complete, true);
});

test("archery begins in the 2019 chapter, pauses during COVID, resumes and continues", async () => {
  const { archeryAt, moments } = await import("../src/archery.js");
  const { chapters, OPENING_DURATION, storyAt } =
    await import("../src/story.js");
  let t = OPENING_DURATION;
  assert.deepEqual(
    chapters.map((c) => {
      const state = archeryAt(storyAt(t + 1));
      t += c.duration;
      return state.index;
    }),
    [-1, -1, -1, 0, 1, 2, 3, 4],
  );
  assert.equal(moments[0].period, "2019");
  assert.equal(moments[1].kind, "paused");
  assert.deepEqual(
    moments.filter((m) => m.marker).map((m) => m.marker),
    ["cranston", "mississauga"],
  );
  assert(
    !moments.slice(3).some((m) => m.marker),
    "Continuing commitment must not invent a new training venue",
  );
});

test("archery detail cues are reversible and do not show the sport before its beginning", async () => {
  const { archeryAt } = await import("../src/archery.js");
  const at = (p) =>
    archeryAt({ legIndex: Math.floor(p), progress: p - Math.floor(p) });
  assert.equal(at(0).index, -1);
  const cranston = stopIndex("cranston-2018");
  assert.equal(at(cranston).index, -1);
  assert.equal(at(cranston + 0.24).index, -1);
  assert.equal(at(cranston + 0.25).moment.id, "beginnings");
  assert.equal(at(cranston + 0.5).moment.id, "pause");
  assert.equal(at(stopIndex("pune-2020") + 0.5).moment.id, "resumption");
  assert.equal(at(stopIndex("mississauga-2021") + 0.5).moment.id, "connection");
  assert.equal(at(stops.length - 1).moment.id, "continuation");
  assert.equal(at(cranston).index, -1);
});

test("arrival pulses reach the rendered instances and repeated cities do not duplicate markers", async () => {
  const THREE = await import("three");
  const { createRoutes } = await import("../src/routes.js");
  const { markerStateAt, cityIds, ARRIVAL_PULSE_MS } =
    await import("../src/marker-state.js");
  const scene = new THREE.Scene();
  const routes = createRoutes(scene);
  const markers = scene.children[0].children.find(
    (node) => node.isInstancedMesh,
  );
  const time = arrivalTime(stopIndex("mississauga-2021")) + ARRIVAL_PULSE_MS / 2;
  const states = markerStateAt(time, { mode: "detail" });
  routes.update(snapshotAt(time), { cities: states });
  const matrix = new THREE.Matrix4();
  markers.getMatrixAt(cityIds.indexOf("mississauga"), matrix);
  assert(
    Math.abs(matrix.elements[0] - 2.4) < 1e-6,
    "Arriving dot should actually grow in the instanced geometry",
  );
  markers.getMatrixAt(cityIds.indexOf("kingston"), matrix);
  assert.equal(
    matrix.elements[0],
    0,
    "Future destinations must not already be drawn",
  );
  assert.equal(markers.count, 7);
  const color = new THREE.Color();
  for (let i = 0; i < markers.count; i++) {
    markers.getColorAt(i, color);
    assert.equal(color.getHex(), 0x4b5320, "City markers retain dark olive green during arrivals");
  }
  const after = markerStateAt(arrivalTime(stopIndex("mississauga-2021")) + ARRIVAL_PULSE_MS + 1, {
    mode: "detail",
  });
  assert.equal(after.find((city) => city.id === "mississauga").scale, 1);
  const revisit = markerStateAt(arrivalTime(stopIndex("cranston-2018")) + 400, { mode: "detail" });
  assert(revisit.find((city) => city.id === "cranston").scale > 2);
  assert.equal(markerStateAt(0).filter((city) => city.visited).length, 1);
  routes.dispose();
});

test("final region fits the four requested cities with breathing room after the earlier close-up", async () => {
  const { cameraFramingAt, finalViewDirection, finalViewDistance } = await import("../src/camera-framing.js");
  const { storyAt, finalViewCities } = await import("../src/story.js");
  const THREE = await import("three");
  for (const [width,height] of [[390,844],[390,664],[768,1024],[1536,864]]) {
    const aspect=width/height;
    const make=time=>cameraFramingAt(storyAt(time),{mode:"intro",time,aspect,overviewDistance:7.2,worldDistance:5.2});
    assert.equal(make(20500).kind,"new-england");
    const final=make(24000);
    assert.equal(final.kind,"destination-region");
    assert(distance(final.direction,finalViewDirection)<1e-9);
    assert.equal(final.distance,finalViewDistance(aspect));
    assert(final.distance>make(20500).distance*1.3);
    const camera=new THREE.PerspectiveCamera(final.fov,aspect,0.005,50);
    camera.setViewOffset(width,height,0,height*final.verticalOffset,width,height);
    camera.position.fromArray(final.direction).multiplyScalar(final.distance);
    camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
    for(const id of finalViewCities) {
      const point=new THREE.Vector3().fromArray(unit(locations[id])).multiplyScalar(1.025).project(camera);
      assert(Math.abs(point.x)<0.52,"Each city needs horizontal breathing room");
      assert(point.y<0.6 && point.y>-0.4,"Each city stays between the header and bottom controls");
    }
    const detail=cameraFramingAt(snapshotAt(DURATION),{mode:"detail",time:DURATION,aspect,overviewDistance:7.2,worldDistance:5.2});
    assert.equal(detail.kind,"destination-region");
    assert(Math.abs(detail.distance-final.distance)<1e-10);
    for(let t=18000;t<24000;t+=20) {
      const a=make(t),b=make(t+0.001);
      assert(a.distance>1.06 && Number.isFinite(a.distance));
      assert(Math.abs(a.distance-b.distance)<0.0001);
      assert(distance(a.direction,b.direction)<0.0001);
    }
  }
});

test("finale keeps the four regional names and all visited dots, and remains reversible/reduced-motion safe", async () => {
  const { markerStateAt } = await import("../src/marker-state.js");
  const { STORY_DURATION } = await import("../src/story.js");
  const final = markerStateAt(STORY_DURATION);
  assert(final.every((city) => city.visited && city.scale === 1));
  assert.deepEqual(
    final.filter((city) => city.labelOpacity > 0).map((city) => city.id),
    ["cranston", "mississauga", "franklin", "kingston"],
  );
  assert.equal(final.find((city) => city.id === "kingston").destination, true);
  const quiet = markerStateAt(arrivalTime(stopIndex("mississauga-2021")) + 400, {
    mode: "detail",
    pulse: false,
  });
  assert(quiet.every((city) => city.scale === 0 || city.scale === 1));
  assert.equal(markerStateAt(0).filter((city) => city.visited).length, 1);
  assert.deepEqual(markerStateAt(STORY_DURATION), final);
});

test("North America gets one context hold, then the eastern corridor fits phone/tablet/desktop", async () => {
  const {
    cameraFramingAt,
    firstNorthAmericaAt,
    corridorCities,
    corridorDirection,
    corridorDistance,
    regionalFov,
  } = await import("../src/camera-framing.js");
  const { storyAt } = await import("../src/story.js");
  const make = (time, aspect = 390 / 844) =>
    cameraFramingAt(storyAt(time), {
      mode: "intro",
      time,
      aspect,
      overviewDistance: 7.2,
      worldDistance: 5.2,
    });
  const first = firstNorthAmericaAt.intro;
  assert.equal(make(first + 400).kind, "north-america");
  assert.equal(make(first + 2400).kind, "corridor");
  assert.equal(make(18500).kind, "corridor");
  assert.equal(make(20500).kind, "new-england");
  assert.equal(make(24000).kind, "destination-region");
  assert.equal(make(15000).kind, "world");
  for (const aspect of [
    375 / 812,
    390 / 844,
    768 / 1024,
    1024 / 768,
    1536 / 864,
  ]) {
    const d = corridorDistance(aspect),
      tanY = Math.tan((regionalFov(aspect) * Math.PI) / 360),
      tanX = tanY * aspect;
    const east = [corridorDirection[2], 0, -corridorDirection[0]];
    const n = Math.hypot(...east);
    east.forEach((v, i) => (east[i] = v / n));
    const north = [
      corridorDirection[1] * east[2],
      corridorDirection[2] * east[0] - corridorDirection[0] * east[2],
      -corridorDirection[1] * east[0],
    ];
    const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
    for (const id of corridorCities) {
      const p = unit(locations[id]).map((v) => v * 1.025),
        depth = d - dot(p, corridorDirection);
      assert(
        Math.abs(dot(p, east) / (depth * tanX)) < (aspect < 1 ? 0.75 : 0.5),
      );
      assert(Math.abs(dot(p, north) / (depth * tanY)) < 0.45);
    }
  }
  for (let t = first - 1000; t < first + 3500; t += 20) {
    const a = make(t),
      b = make(t + 0.001);
    assert(a.distance > 1.3 && Number.isFinite(a.distance));
    assert(Math.abs(a.distance - b.distance) < 0.0001);
    assert(Math.abs(a.fov - b.fov) < 0.0001);
    assert(distance(a.direction, b.direction) < 0.0001);
  }
});
