// Build-time adapter: reuse the approved production markup and controller.
// Reads only public website source; never writes to the production homepage.
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
export function homepageHighlights() {
  const homepage = read("../../../src/index.html");
  const script = read("../../../public/responsive-review.js");
  const markup = homepage.match(
    /<section class="wrap current-work"[\s\S]*?<\/section>/,
  )?.[0];
  const controller = script.split(
    "// Mobile card stack with swipe and accessible direct-selection controls.",
  )[1]?.split("// First-visit opening:")[0];
  if (!markup || !controller)
    throw new Error("Production highlight markup/controller changed; review the adapter.");
  return {
    markup: markup.replace(
      'class="wrap current-work"',
      'class="homepage-cards current-work" id="pursuits" tabindex="-1"',
    ),
    controller,
  };
}
