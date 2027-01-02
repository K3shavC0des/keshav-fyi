import data from "./data/archery.json" with { type: "json" };
import { chapters } from "./story.js";
import { stopIndex } from "./journey.js";
export const { moments } = data;
const chapterOrder = new Map(chapters.map((chapter, i) => [chapter.id, i]));
const detailPositions = moments.map(moment => stopIndex(moment.detailStop) + moment.detailProgress);
export function archeryAt(snapshot) {
  // Detail positions are visual cues in the illustrative relocation playback,
  // not conversions to calendar dates. Exact dates are not inferred.
  let index = -1;
  for (let i = 0; i < moments.length; i++) {
    const reached = Number.isInteger(snapshot.chapterIndex)
      ? snapshot.chapterIndex >= chapterOrder.get(moments[i].chapter)
      : snapshot.legIndex + snapshot.progress >= detailPositions[i];
    if (reached) index = i;
  }
  return { index, moment: moments[index] ?? null };
}
