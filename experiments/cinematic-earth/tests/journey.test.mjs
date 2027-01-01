import test from "node:test";
import assert from "node:assert/strict";
import {
  locations,
  stops,
  legs,
  DURATION,
  snapshotAt,
  arrivalTime,
} from "../src/journey.js";
import { unit, greatCircle, arcPoint, angularDistance } from "../src/geo.js";
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test("relocation ordering preserves early returns and both 2018 moves", () => {
  assert.deepEqual(
    stops.map((s) => `${s.year}:${s.location}`),
    [
      "2008:patna",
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
  for (const stop of stops.slice(1, 5))
    assert.equal(stop.datePrecision, "approximate-year");
  assert.equal(locations.patna.kind, "city");
  assert.equal(stops[0].note, "Born in Patna, Bihar.");
  assert.equal(stops.at(-1).note, "Choosing Queen’s University.");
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
  assert.equal(snapshotAt(DURATION).index, 11);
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
    Array.from({ length: 12 }, (_, i) => i),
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
  assert.equal(storyAt(STORY_DURATION).index, 11);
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
  assert.equal(at(7).index, -1);
  assert.equal(at(7.24).index, -1);
  assert.equal(at(7.25).moment.id, "beginnings");
  assert.equal(at(7.5).moment.id, "pause");
  assert.equal(at(8.5).moment.id, "resumption");
  assert.equal(at(9.5).moment.id, "connection");
  assert.equal(at(11).moment.id, "continuation");
  assert.equal(at(7).index, -1);
});
