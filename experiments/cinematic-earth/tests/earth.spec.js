import { test, expect } from "@playwright/test";
const earthWidth = async (page) =>
  page.locator("canvas").evaluate((c) => {
    const gl = c.getContext("webgl2"),
      pixels = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let left = c.width,
      right = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        if (pixels[(y * c.width + x) * 4 + 3] > 240) {
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
    return right - left;
  });
const ready = async (page) => {
  await page.goto("/");
  await expect(page.locator("#play")).toBeEnabled();
  await expect(page.locator("canvas")).toBeVisible();
};

const explore = async (page, advanced = false) => {
  if (
    (await page.locator(".experience").getAttribute("data-phase")) !== "explore"
  )
    await page.getByRole("button", { name: /Skip to explore/ }).click();
  if (
    advanced &&
    !(await page.locator("#explore-tools").evaluate((el) => el.open))
  )
    await page.locator("#explore-tools summary").click();
};

test("journey completes after seeking, and pause/resume/replay/skip work", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await ready(page);
  await page
    .getByRole("button", { name: /Pause (journey|introduction)/ })
    .click();
  const closeEarthWidth = await earthWidth(page);
  const progress = await page
    .locator("#progress")
    .evaluate((el) => String(el.value));
  await page.waitForTimeout(250);
  expect(
    await page.locator("#progress").evaluate((el) => String(el.value)),
  ).toBe(progress);
  await explore(page, true);
  // Scrub close to the end to test real completion without waiting through the entire review sequence.
  await page.locator("#progress").evaluate((el) => {
    el.value = ".94";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page
    .getByRole("button", { name: /Resume (journey|introduction)/ })
    .click();
  await expect(page.locator("#mode")).toHaveText("Explore freely", {
    timeout: 18000,
  });
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-framing",
    "destination-region",
  );
  expect(await earthWidth(page)).toBeGreaterThanOrEqual(closeEarthWidth * 0.95);
  await expect(page.locator("#view-name")).toHaveText("Kingston");
  expect(await page.locator("#progress").inputValue()).toBe("1");
  await page
    .getByRole("button", { name: /Replay (journey|introduction)/ })
    .click();
  await expect(page.locator("#mode")).toHaveText("Guided journey");
  await page.getByRole("button", { name: /Skip to explore/ }).click();
  await expect(page.locator("#mode")).toHaveText("Explore freely");
  expect(errors).toEqual([]);
});

test("drag cancels cinematic ownership; keyboard and regional views work", async ({
  page,
}) => {
  await ready(page);
  const canvas = page.locator("canvas");
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(page.locator("#mode")).toHaveText("Explore freely");
  await canvas.focus();
  const before = await canvas.screenshot();
  await page.keyboard.press("ArrowRight");
  expect(Buffer.compare(before, await canvas.screenshot())).not.toBe(0);
  await explore(page, true);
  await page.locator("#stop-select").selectOption("12");
  await expect(page.locator("#view-name")).toHaveText("Kingston");
  await page.locator("#stop-select").selectOption("0");
  await expect(page.locator("#view-name")).toContainText("Patna");
  // Ensure the retained still frame actually contains the globe after view selection.
  expect(
    await canvas.evaluate((c) => {
      const gl = c.getContext("webgl2"),
        pixel = new Uint8Array(4);
      gl.readPixels(
        c.width / 2,
        c.height / 2,
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixel,
      );
      return pixel[3];
    }),
  ).toBeGreaterThan(0);
});

test("reduced motion is still; changing preference stops a running sample", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await expect(page.locator("#mode")).toHaveText("Explore freely");
  expect(
    await page.locator("#progress").evaluate((el) => String(el.value)),
  ).toBe("0");
  const before = await page.locator("canvas").screenshot();
  await page.waitForTimeout(300);
  expect(
    Buffer.compare(before, await page.locator("canvas").screenshot()),
  ).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page
    .getByRole("button", { name: /Play (journey|introduction)/ })
    .click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#mode")).toHaveText("Explore freely");
});

test("texture failure keeps fallback and direct links", async ({ page }) => {
  await page.route("**/textures/earth.jpg", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("unavailable");
  await expect(page.locator("#fallback")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Portfolio/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Resume/ })).toBeVisible();
  await expect(page.locator("#play")).toBeDisabled();
});

test("WebGL unavailable and lost context both preserve usable content", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith("webgl")
        ? null
        : original.call(this, type, ...args);
    };
  });
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("unavailable");
  await expect(page.locator("#fallback")).toBeVisible();
});

test("context loss stops animation and reveals fallback", async ({ page }) => {
  await ready(page);
  await page
    .locator("canvas")
    .evaluate((canvas) =>
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true })),
    );
  await expect(page.locator("#status")).toContainText("interrupted");
  await expect(page.locator("#fallback")).toBeVisible();
  await expect(page.locator("#play")).toBeDisabled();
});

test("no JavaScript retains navigation and static Earth", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:5173/");
  await expect(page.locator("#fallback")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Resume/ })).toBeVisible();
  await expect(page.locator("#status")).toContainText("Static Earth ready");
  await expect(page.locator("#play")).toBeDisabled();
  await page.locator("#journey-text summary").click();
  await expect(page.locator("#journey-text li")).toHaveCount(13);
  await context.close();
});

test("responsive layouts avoid horizontal overflow and keep controls reachable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  for (const [width, height] of [
    [375, 812],
    [390, 844],
    [393, 852],
    [402, 874],
    [414, 896],
    [440, 956],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1536, 864],
    [1920, 1080],
    [3840, 2160],
    [844, 390],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(60);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `${width}×${height} overflow`,
    ).toBe(true);
    const box = await page.locator("canvas").boundingBox();
    expect(box.x).toBe(0);
    expect(box.y).toBe(0);
    expect(box.width).toBe(width);
    expect(box.height).toBeGreaterThanOrEqual(height);
    expect(
      await page.locator("canvas").evaluate((c) => c.width * c.height),
    ).toBeLessThanOrEqual(2400000);
    const skipBox = await page.locator("#replay-intro").boundingBox();
    expect(skipBox.x).toBeGreaterThanOrEqual(0);
    expect(skipBox.x + skipBox.width).toBeLessThanOrEqual(width);
    if (height >= 600)
      expect(skipBox.y + skipBox.height).toBeLessThanOrEqual(height);
    await expect(page.locator("#replay-intro")).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: `test-results/${test.info().project.name}-mobile.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.screenshot({
    path: `test-results/${test.info().project.name}-desktop.png`,
    fullPage: true,
  });
});

test("touch rotation owns vertical gestures on the canvas, not the document", async ({
  browser,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "CDP touch injection is Chromium-only; physical Safari still needs review.",
  );
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await ready(page);
  const before = await page.locator("canvas").screenshot();
  const box = await page.locator("canvas").boundingBox();
  const y = box.y + box.height * 0.44,
    x = box.x + box.width * 0.5;
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let dy = 10; dy <= 90; dy += 10)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + dy }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(
    Buffer.compare(before, await page.locator("canvas").screenshot()),
  ).not.toBe(0);
  await context.close();
});

test("paused and hidden views do not keep drawing; visibility resume preserves time", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.earthDrawCount = 0;
    const draw = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      window.earthDrawCount += 1;
      return draw.apply(this, args);
    };
  });
  await ready(page);
  await page
    .getByRole("button", { name: /Pause (journey|introduction)/ })
    .click();
  const drawCount = await page.evaluate(() => window.earthDrawCount);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.earthDrawCount)).toBe(drawCount);
  await page
    .getByRole("button", { name: /Resume (journey|introduction)/ })
    .click();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenProgress = await page
    .locator("#progress")
    .evaluate((el) => el.valueAsNumber);
  const hiddenDraws = await page.evaluate(() => window.earthDrawCount);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.earthDrawCount)).toBe(hiddenDraws);
  expect(
    await page.locator("#progress").evaluate((el) => el.valueAsNumber),
  ).toBe(hiddenProgress);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect
    .poll(() => page.locator("#progress").evaluate((el) => el.valueAsNumber))
    .toBeGreaterThan(hiddenProgress);
});

test("full-screen scene offers a working path to pursuits without rotating or waiting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await explore(page);
  await page.locator(".continue").click();
  await expect(page.locator("#pursuits")).toBeFocused();
  await expect(
    page.getByRole("link", { name: /^Software Engineering/ }),
  ).toBeInViewport();
  await expect(page.getByRole("link", { name: /^Portfolio/ })).toBeInViewport();
  await expect(page.getByRole("link", { name: /^Resume/ })).toBeInViewport();
});

test("every stop is selectable; previous/next and backward seek retain chronological order", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await explore(page, true);
  const cities = [
    "Patna",
    "Pune",
    "Atlanta",
    "Pune",
    "Atlanta",
    "Pune",
    "Cranston",
    "Atlanta",
    "Cranston",
    "Pune",
    "Mississauga",
    "Franklin",
    "Kingston",
  ];
  await expect(
    page.getByRole("button", { name: "Previous stop" }),
  ).toBeDisabled();
  for (let i = 0; i < cities.length; i++) {
    await page.locator("#stop-select").selectOption(String(i));
    await expect(page.locator("#view-name")).toContainText(cities[i]);
    await expect(page.locator("#stop-count")).toHaveText(`${i + 1} / 13`);
  }
  await expect(page.getByRole("button", { name: "Next stop" })).toBeDisabled();
  await page.getByRole("button", { name: "Previous stop" }).click();
  await expect(page.locator("#view-name")).toHaveText("Franklin");
  await page.getByRole("button", { name: "Next stop" }).click();
  await expect(page.locator("#journey-note")).toHaveText(
    "Choosing Queen’s University.",
  );
  await page.locator("#progress").fill("0");
  await expect(page.locator("#view-name")).toContainText("Patna");
});

test("WebGL failure still offers the complete readable timeline and working stop selector", async ({
  page,
}) => {
  await page.route("**/textures/earth.jpg", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("unavailable");
  await explore(page, true);
  await page.locator("#stop-select").selectOption("12");
  await expect(page.locator("#view-name")).toHaveText("Kingston");
  await page.locator("#journey-text summary").click();
  await expect(page.locator("#journey-text li")).toHaveCount(13);
  await expect(page.locator("#journey-text")).toContainText("Patna, Bihar");
});

test("opening, story and exploration expose one level of controls at a time", async ({
  page,
}) => {
  await ready(page);
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "opening",
  );
  await expect(page.locator("#headline")).toBeVisible();
  await expect(page.locator("#story-caption")).toBeHidden();
  await expect(page.locator("#places-layer")).toBeHidden();
  await expect(page.locator("#stop-select")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Pause introduction" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /^Resume/ })).toBeVisible();
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "story",
    { timeout: 5000 },
  );
  await expect(page.locator("#headline")).toBeHidden();
  await expect(page.locator("#story-caption")).toBeVisible();
  await expect(page.locator("#tour-mode")).toBeHidden();
  await expect(page.locator("#chapter-quality")).toBeHidden();
  await expect(page.locator("#archery-status")).toBeHidden();
  await explore(page);
  await expect(page.locator("#story-caption")).toBeHidden();
  await expect(page.locator("#headline")).toBeHidden();
  await expect(page.locator("#places-layer")).toBeVisible();
  await expect(page.locator("#stop-select")).toBeHidden();
  await page.locator("#explore-tools summary").click();
  await expect(page.locator("#stop-select")).toBeVisible();
  await expect(page.locator("#progress")).toBeVisible();
  await page.getByRole("button", { name: "Play detailed journey" }).click();
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "story",
  );
  await expect(page.locator("#explore-tools")).toBeHidden();
  await expect(page.locator("#view-name")).toBeVisible();
  await explore(page);
  await page
    .getByRole("button", { name: /Replay introduction|Play introduction/ })
    .click();
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "opening",
  );
});

test("returning visitors skip automatic introduction; explicit replay remains available", async ({
  page,
}) => {
  await ready(page);
  await explore(page);
  await page.locator(".continue").click();
  await page.reload();
  await expect(page.locator("#play")).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Replay introduction" }),
  ).toBeVisible();
  await expect(page.locator("#chapter-index")).toHaveText("CHAPTER 8 / 8");
  await expect(page.locator("#status")).toContainText("Welcome back");
  const before = await page.locator("#progress").inputValue();
  await page.waitForTimeout(250);
  expect(await page.locator("#progress").inputValue()).toBe(before);
  await page.getByRole("button", { name: "Replay introduction" }).click();
  await expect(page.locator("#chapter-index")).toHaveText("CHAPTER 1 / 8");
});

test("storage denial does not block the introduction or its controls", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("Storage unavailable", "SecurityError");
      },
    }),
  );
  await ready(page);
  await expect(
    page.getByRole("button", { name: "Pause introduction" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Skip to explore/ }).click();
  await expect(page.locator("#mode")).toHaveText("Explore freely");
});

test("all eight chapters remain readable without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:5173/");
  await page.locator("#story-text summary").click();
  await expect(page.locator("#story-text li")).toHaveCount(8);
  await expect(page.locator("#story-text li").last()).toContainText(
    "Queen’s University",
  );
  await context.close();
});

// Read the retained GPU buffer, not a screenshot that could include HTML overlays.
const globePixels = (page) =>
  page.locator("canvas").evaluate((c) => {
    const gl = c.getContext("webgl2"),
      data = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(
      0,
      0,
      c.width,
      c.height,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      data,
    );
    return data.reduce((sum, value, i) => sum + value * ((i % 7) + 1), 0);
  });

test("archery and place layers are independent and do not draw sport before 2019", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await expect(page.locator("#archery-status")).toHaveAttribute(
    "data-phase",
    "not-started",
  );
  const before = await globePixels(page);
  await page.getByRole("button", { name: "Archery", exact: true }).click();
  expect(await globePixels(page)).toBe(before);
  await expect(page.locator("#archery-layer")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.getByRole("button", { name: "Archery", exact: true }).click();
  await explore(page, true);
  await page.locator("#stop-select").selectOption("10");
  await page.getByRole("button", { name: "Places", exact: true }).click();
  const withSport = await globePixels(page);
  await page.getByRole("button", { name: "Archery", exact: true }).click();
  expect(await globePixels(page)).not.toBe(withSport);
  await page.getByRole("button", { name: "Archery", exact: true }).click();
  expect(await globePixels(page)).toBe(withSport);
  await expect(page.locator("#places-layer")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("archery status follows pause/resumption and remains correct after backwards seeking", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await explore(page, true);
  for (const [stop, phase] of [
    ["8", "not-started"],
    ["9", "pause"],
    ["10", "resumption"],
    ["11", "connection"],
    ["12", "continuation"],
    ["0", "not-started"],
  ]) {
    await page.locator("#stop-select").selectOption(stop);
    await expect(page.locator("#archery-status")).toHaveAttribute(
      "data-phase",
      phase,
    );
  }
});

test("archery trail link reveals five readable moments and a patterned pause without waiting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await explore(page);
  await page.locator("#archery-trail-link").click();
  await expect(page.locator("#archery-text")).toHaveAttribute("open", "");
  await expect(page.locator("#archery-text li")).toHaveCount(5);
  const pause = page.locator("#archery-text li[data-kind=paused]");
  await expect(pause).toContainText("2020–2021");
  expect(
    await pause.evaluate((el) => getComputedStyle(el).borderLeftStyle),
  ).toBe("dashed");
  await expect(page.locator("#mode")).toHaveText("Explore freely");
});

test("archery timeline remains complete without WebGL or JavaScript", async ({
  page,
  browser,
}) => {
  await page.route("**/textures/earth.jpg", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("unavailable");
  await expect(page.locator("#archery-layer")).toBeDisabled();
  await explore(page);
  await page.locator("#archery-trail-link").click();
  await expect(page.locator("#archery-text li")).toHaveCount(5);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto("http://127.0.0.1:5173/");
  await plain.locator("#archery-text summary").click();
  await expect(plain.locator("#archery-text li")).toHaveCount(5);
  await expect(plain.locator("#archery-text")).toContainText(
    "Canadian sporting connection",
  );
  await context.close();
});

test("technology trail stays outside the intro and opens four project milestones on phones", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await expect(page.locator("#technology-trail-link")).toBeHidden();
  await explore(page);
  await expect(page.locator("#technology-text")).not.toHaveAttribute(
    "open",
    "",
  );
  await page.locator("#technology-trail-link").click();
  await expect(page.locator("#technology-text")).toHaveAttribute("open", "");
  await expect(page.locator("#technology-text")).toBeFocused();
  await expect(page.locator("#technology-text li")).toHaveCount(4);
  await expect(page.locator("#technology-text")).toContainText("remotely");
  expect(
    await page
      .locator("#technology-text li")
      .evaluateAll((items) => items.map((item) => item.dataset.project)),
  ).toEqual(["swipehire", "straight", "qstudy", "sarview"]);
  await expect(page.locator("#technology-text li").first()).toContainText(
    "June–July 2025",
  );
  await expect(page.locator("#technology-text a").first()).toHaveAttribute(
    "href",
    "https://portfolio.keshav.fyi/projects.html#swipehire",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const top = await page
    .locator("#technology-text")
    .evaluate((el) => el.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(90);
  await expect(page.locator("#mode")).toHaveText("Explore freely");
});

test("technology evidence remains readable without WebGL and without JavaScript", async ({
  page,
  browser,
}) => {
  await page.route("**/textures/earth.jpg", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#status")).toContainText("unavailable");
  await page.locator("#technology-trail-link").click();
  await expect(page.locator("#technology-text li")).toHaveCount(4);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto("http://127.0.0.1:5173/");
  await plain.locator("#technology-text summary").click();
  await expect(plain.locator("#technology-text li")).toHaveCount(4);
  await expect(plain.locator("#technology-text")).toContainText("Node.js");
  await context.close();
});

test("Skip works during texture loading and does not restart playback when loading finishes", async ({
  page,
}) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/textures/earth.jpg", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("button", { name: /Skip to explore/ }),
    ).toBeEnabled();
    await page.getByRole("button", { name: /Skip to explore/ }).click();
    await expect(page.locator(".experience")).toHaveAttribute(
      "data-phase",
      "explore",
    );
  } finally {
    release();
  }
  await expect(page.locator("#replay-intro")).toBeEnabled();
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "explore",
  );
  await expect(
    page.getByRole("button", { name: "Pause introduction" }),
  ).toHaveCount(0);
});
