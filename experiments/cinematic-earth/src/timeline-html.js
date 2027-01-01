// Build-time only. The JSON is a deliberately limited local-review data set,
// never an import of internal LIFE_TIMELINE or other private documentation.
export function timelineHTML(data, story, archery, technology) {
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
    `${stop.dateLabel} · ${data.locations[stop.location].name}`;
  return {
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
          `<li><span>${escape(c.period)} · ${escape(c.title)}</span><p>${escape(c.copy)}</p></li>`,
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
