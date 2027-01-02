// Build-time only. The JSON is a deliberately limited local-review data set,
// never an import of internal LIFE_TIMELINE or other private documentation.
import { connectionForChapter } from "./connections.js";
export function timelineHTML(
  data,
  story,
  archery,
  technology,
  experiences,
) {
  const escape = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const describe = (stop) =>
    `${stop.dateLabel} · ${data.locations[stop.location].name}, ${data.locations[stop.location].country}`;
  return {
    experiences: experiences.connections
      .map(
        (item, i) =>
          `<details class="experience-connection" id="experience-${escape(item.id)}" tabindex="-1"${i === 0 ? " open" : ""}><summary><span>${escape(item.title)}</span><small>${escape(item.summary)}</small></summary><div><p><span class="connection-label">Experience</span>${escape(item.experience)}</p><p><span class="connection-label">In practice</span>${escape(item.practice)}</p><nav aria-label="${escape(item.title)} evidence">${item.links.map((link) => `<a href="${escape(link.href)}">${escape(link.label)} ↗</a>`).join("")}</nav></div></details>`,
      )
      .join(""),
    technology: technology.moments
      .map(
        (m) =>
          `<li data-project="${escape(m.id)}"><span class="technology-period">${escape(m.period)}</span><h3>${escape(m.title)}</h3><p>${escape(m.copy)}</p><p class="technology-stack">${escape(m.stack)}</p><a href="${escape(m.href)}">${escape(m.linkLabel)} <span aria-hidden="true">↗</span></a></li>`,
      )
      .join(""),
    archery: archery.moments
      .map(
        (m) =>
          `<li data-moment="${escape(m.id)}" data-kind="${escape(m.kind)}"><span class="archery-period">${escape(m.period)}${m.kind === "paused" ? " · Ⅱ Pause" : ""}</span><h3>${escape(m.title)}</h3><p>${escape(m.copy)}</p></li>`,
      )
      .join(""),
    firstTitle: escape(story.chapters[0].title),
    firstCopy: escape(story.chapters[0].copy),
    firstPeriod: escape(story.chapters[0].period),
    chapters: story.chapters
      .map(
        (c) =>
          `<li><span>${escape(c.period)} · ${escape(c.title)}</span><p>${escape(c.copy)}</p><a data-experience="${escape(connectionForChapter(c))}" href="#experience-${escape(connectionForChapter(c))}">Explore the connection ↗</a></li>`,
      )
      .join(""),
    options: data.stops
      .map(
        (stop, i) => `<option value="${i}">${escape(describe(stop))}</option>`,
      )
      .join(""),
    list: data.stops
      .map(
        (stop) =>
          `<li><span>${escape(describe(stop))}</span><p>${escape(stop.note)}</p></li>`,
      )
      .join(""),
  };
}
