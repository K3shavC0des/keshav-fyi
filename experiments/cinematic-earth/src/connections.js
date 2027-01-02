import { chapters } from "./story.js";
const byQuality = {
  Curiosity: "curiosity",
  Adaptability: "adaptability",
  Connection: "collaboration",
  Discipline: "commitment",
  Resilience: "commitment",
  Commitment: "commitment",
  Collaboration: "collaboration",
  Independence: "independence",
};
export const connectionForChapter = (chapter) => byQuality[chapter.quality];
export function connectionForStop(index) {
  const chapter = chapters.find((c) => c.endStop >= index) ?? chapters.at(-1);
  return connectionForChapter(chapter);
}
