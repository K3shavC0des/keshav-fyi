import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { timelineHTML } from "./src/timeline-html.js";
import { homepageHighlights } from "./tools/homepage-highlights.mjs";
export default defineConfig({
  base: "./",
  define: {
    __COUNTRY_OVERLAY_VERSION__: JSON.stringify(
      createHash("sha256")
        .update(
          readFileSync(
            new URL("./public/textures/country-flags.png", import.meta.url),
          ),
        )
        .digest("hex")
        .slice(0, 12),
    ),
  },
  plugins: [
    {
      name: "production-highlight-controller",
      resolveId(id) {
        if (id === "virtual:homepage-card-controller") return "\0" + id;
      },
      load(id) {
        if (id === "\0virtual:homepage-card-controller")
          return homepageHighlights().controller;
      },
    },
    {
      name: "accessible-journey",
      transformIndexHtml(html) {
        const data = JSON.parse(
          readFileSync(
            new URL("./src/data/journey.json", import.meta.url),
            "utf8",
          ),
        );
        const story = JSON.parse(
          readFileSync(
            new URL("./src/data/chapters.json", import.meta.url),
            "utf8",
          ),
        );
        const archery = JSON.parse(
          readFileSync(
            new URL("./src/data/archery.json", import.meta.url),
            "utf8",
          ),
        );
        const technology = JSON.parse(
          readFileSync(
            new URL("./src/data/technology.json", import.meta.url),
            "utf8",
          ),
        );
        const experiences = JSON.parse(
          readFileSync(
            new URL("./src/data/experiences.json", import.meta.url),
            "utf8",
          ),
        );
        const rendered = timelineHTML(
          data,
          story,
          archery,
          technology,
          experiences,
        );
        return html
          .replace("<!-- JOURNEY_OPTIONS -->", rendered.options)
          .replace("<!-- JOURNEY_COUNT -->", String(data.stops.length))
          .replace("<!-- JOURNEY_LIST -->", rendered.list)
          .replace("<!-- STORY_TITLE -->", rendered.firstTitle)
          .replace("<!-- STORY_COPY -->", rendered.firstCopy)
          .replace("<!-- STORY_PERIOD -->", rendered.firstPeriod)
          .replace("<!-- STORY_CHAPTERS -->", rendered.chapters)
          .replace("<!-- ARCHERY_MOMENTS -->", rendered.archery)
          .replace("<!-- TECHNOLOGY_MOMENTS -->", rendered.technology)
          .replace("<!-- HOMEPAGE_HIGHLIGHTS -->", homepageHighlights().markup)
          .replace("<!-- EXPERIENCE_CONNECTIONS -->", rendered.experiences);
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: { strict: true, allow: [fileURLToPath(new URL(".", import.meta.url))] },
  },
  preview: { host: "127.0.0.1", port: 5174, strictPort: true },
  build: {
    target: ["es2022", "safari16"],
    outDir: "dist",
    emptyOutDir: true,
    rolldownOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        credits: fileURLToPath(new URL("./credits.html", import.meta.url)),
      },
    },
  },
});
