import data from "./data/journey.json" with { type: "json" };
import { unit, greatCircle, angularDistance } from "./geo.js";
export const { locations, stops } = data;
export function stopIndex(id) {
  const index = stops.findIndex(stop => stop.id === id);
  if (index < 0) throw new Error(`Unknown journey stop: ${id}`);
  return index;
}
export function ease(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}
const arrivals = [0];
let time = 1100;
export const legs = stops.slice(1).map((stop, i) => {
  const from = unit(locations[stops[i].location]),
    to = unit(locations[stop.location]);
  const travel = angularDistance(from, to) > 1 ? 3600 : 2200;
  const hold = i === stops.length - 2 ? 2000 : 900;
  const leg = {
    from,
    to,
    fromIndex: i,
    toIndex: i + 1,
    start: time,
    travel,
    arrival: time + travel,
    end: time + travel + hold,
  };
  arrivals.push(leg.arrival);
  time = leg.end;
  return leg;
});
export const DURATION = time;
export const arrivalTime = (index) => arrivals[index];
export function snapshotAt(ms) {
  const time = Math.max(0, Math.min(ms, DURATION));
  const legIndex = legs.findIndex((leg) => time < leg.end);
  const leg = legs[legIndex < 0 ? legs.length - 1 : legIndex];
  const raw = Math.max(0, Math.min((time - leg.start) / leg.travel, 1));
  const progress = ease(raw);
  const index = raw < 0.5 ? leg.fromIndex : leg.toIndex;
  return {
    time,
    legIndex: legIndex < 0 ? legs.length - 1 : legIndex,
    progress,
    index,
    direction: greatCircle(leg.from, leg.to, progress),
    complete: time === DURATION,
  };
}
