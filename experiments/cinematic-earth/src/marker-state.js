import { locations, stops, arrivalTime, DURATION, ease } from "./journey.js";
import { storyAt, STORY_DURATION, OPENING_DURATION, finalViewCities } from "./story.js";

export const cityIds = Object.keys(locations);
export const ARRIVAL_PULSE_MS = 800;
export const LABEL_APPROACH_MS = 1100;
export const LABEL_FADE_IN_MS = 450;
const firstVisits = new Map();
stops.forEach((stop, index) => {
  if (!firstVisits.has(stop.location)) firstVisits.set(stop.location, index);
});
// Map actual arrivals into each clock once. Repeated visits retrigger the same
// city marker; they never create duplicate labels or imply invented dates.
const detailArrivals = stops.map((_, i) => arrivalTime(i));
const introArrivals = detailArrivals.map((arrival, i) => {
  if (i === 0) return 0;
  let low = OPENING_DURATION,
    high = STORY_DURATION;
  for (let n = 0; n < 40; n++) {
    const mid = (low + high) / 2;
    if (storyAt(mid).journeyTime < arrival) low = mid;
    else high = mid;
  }
  return high;
});
export function markerStateAt(
  time,
  { mode = "intro", pulse = true, settled = false } = {},
) {
  const arrivals = mode === "intro" ? introArrivals : detailArrivals;
  const duration = mode === "intro" ? STORY_DURATION : DURATION;
  const finalArrival = arrivals.at(-1);
  const fade =
    settled && time >= finalArrival
      ? 1
      : ease(
          Math.max(
            0,
            Math.min((time - finalArrival) / (duration - finalArrival), 1),
          ),
        );
  const visited = new Map();
  stops.forEach((stop, i) => {
    if (time + 0.00001 >= arrivals[i])
      visited.set(stop.location, { stop: i, at: arrivals[i] });
  });
  const latest = [...visited.entries()].sort(
    (a, b) => b[1].at - a[1].at,
  )[0]?.[0];
  return cityIds.map((id) => {
    const visit = visited.get(id);
    const firstVisit = firstVisits.get(id);
    const arrival = arrivals[firstVisit];
    const revealStart = Math.max(arrivals[Math.max(0, firstVisit - 1)], arrival - LABEL_APPROACH_MS);
    const revealDuration = Math.min(LABEL_FADE_IN_MS, arrival - revealStart);
    // Preview the incoming destination, without marking its dot visited early.
    // Finish the fade before the eased line looks visually complete.
    const approach = !visit && revealDuration > 0
      ? ease(Math.max(0, Math.min((time - revealStart) / revealDuration, 1)))
      : 0;
    const pulseAt =
      id === stops[0].location && visit?.stop === 0 && mode === "intro"
        ? OPENING_DURATION
        : visit?.at;
    const age = time - pulseAt;
    const pulseAmount =
      pulse && visit && age >= 0 && age < ARRIVAL_PULSE_MS
        ? Math.sin((Math.PI * age) / ARRIVAL_PULSE_MS)
        : 0;
    const destination = id === stops.at(-1).location && time >= finalArrival;
    return {
      id,
      visited: Boolean(visit),
      active: id === latest,
      destination,
      approaching: !visit && approach > 0,
      scale: visit ? 1 + pulseAmount * 1.4 : 0,
      labelOpacity: visit ? (finalViewCities.includes(id) ? 1 : 1 - fade) : approach,
    };
  });
}
