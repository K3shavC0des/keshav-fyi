import data from "./data/chapters.json" with { type: "json" };
import { locations, stops, arrivalTime, snapshotAt, ease } from "./journey.js";
import { unit, greatCircle } from "./geo.js";
export const { chapters } = data;
export const finalViewCities = chapters.at(-1).visibleCities;
export const OPENING_DURATION = data.openingDuration;
let end = OPENING_DURATION;
const schedule = chapters.map((chapter, i) => {
  const start = end;
  end += chapter.duration;
  return {
    chapter,
    start,
    end,
    from: unit(locations[i === 0 ? stops[chapter.startStop].location : chapters[i - 1].view]),
    to: unit(locations[chapter.view]),
  };
});
export const STORY_DURATION = end;
export function storyAt(ms) {
  const time = Math.max(0, Math.min(ms, STORY_DURATION));
  let index = schedule.findIndex((item) => time < item.end);
  if (index < 0) index = schedule.length - 1;
  const item = schedule[index],
    local = Math.max(
      0,
      Math.min((time - item.start) / item.chapter.duration, 1),
    );
  // Arrive in Kingston before the finale ends, leaving time for its arrival
  // pulse and the other city names to dissolve within the existing 24 seconds.
  const travelLocal =
    index === schedule.length - 1 ? Math.min(local / 0.45, 1)
      : item.chapter.id === "horizons" ? Math.min(local / 0.65, 1) : local;
  const fromTime = arrivalTime(item.chapter.startStop),
    toTime = arrivalTime(item.chapter.endStop);
  const journeyTime = fromTime + (toTime - fromTime) * ease(travelLocal);
  return {
    ...snapshotAt(journeyTime),
    direction: greatCircle(item.from, item.to, ease(local)),
    complete: time === STORY_DURATION,
    opening: time < OPENING_DURATION,
    chapterIndex: index,
    chapter: item.chapter,
    chapterProgress: local,
    journeyTime,
  };
}
