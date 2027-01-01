import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const prefix = "/preview/cinematic/";
const report = JSON.parse(await readFile(new URL("../.build/parallel-build.json", import.meta.url), "utf8"));
const digest = (body) => createHash("sha256").update(body).digest("hex");

test("root still serves the byte-identical existing homepage and assets, without preview links", async ({ page, request }) => {
  await page.addInitScript(() => sessionStorage.setItem("keshav-intro-seen", "1"));
  const response = await page.goto("/");
  expect(digest(await response.body())).toBe(report.baseline["index.html"]);
  await expect(page.locator(".orbit-scene")).toBeVisible();
  await expect(page.locator("#headline")).toHaveCount(0);
  await expect(page.locator('a[href*="/preview/"]')).toHaveCount(0);
  for (const name of ["style.css", "orbit.js", "world-countries.json", "globe-fallback.png"]) {
    const asset = await request.get(`/${name}`);
    expect(asset.status()).toBe(200);
    expect(digest(await asset.body())).toBe(report.baseline[name]);
  }
  expect(response.headers()["x-robots-tag"]).toBeUndefined();
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).not.toContain("/preview/");
});

test("nested Earth loads its own assets, controls, evidence and credits in both engines", async ({ page }) => {
  const errors = [], failed = [], textures = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) failed.push(response.url());
    if (response.url().includes("textures/earth.jpg")) textures.push(new URL(response.url()).pathname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(prefix);
  await expect(page.locator("#play")).toBeEnabled();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  expect([...new Set(textures)]).toEqual([`${prefix}textures/earth.jpg`]);
  await page.locator("#technology-trail-link").click();
  await expect(page.locator("#technology-text")).toHaveAttribute("open", "");
  await expect(page.locator("#technology-text li")).toHaveCount(4);
  await page.locator('footer a[href="./credits.html"]').click();
  await expect(page).toHaveURL(new RegExp(`${prefix}credits\\.html$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,nofollow");
  await page.getByRole("link", { name: "← Earth preview" }).click();
  await expect(page).toHaveURL(new RegExp(`${prefix}$`));
  await expect(page.locator("#play")).toBeEnabled();
  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

test("existing and cinematic introductions keep independent session memory", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => sessionStorage.setItem("keshav-intro-seen", "1"));
  await page.goto(prefix);
  await expect(page.locator("#skip")).toBeVisible();
  await page.locator("#skip").click();
  await expect(page.locator("#explore-summary")).toBeVisible();
  expect(await page.evaluate(() => ({
    existing: sessionStorage.getItem("keshav-intro-seen"),
    cinematic: sessionStorage.getItem("keshav-earth-intro-seen-v1"),
  }))).toEqual({ existing: "1", cinematic: "1" });
  await page.goto("/");
  await expect(page.locator(".orbit-scene")).toBeVisible();
  await page.goto(prefix);
  await expect(page.locator("#play")).toBeEnabled();
  await expect(page.locator(".experience")).toHaveAttribute("data-phase", "explore");
});

test("direct links redirect to the directory index, and private/source paths stay unavailable", async ({ request }) => {
  const redirect = await request.get("/preview/cinematic?review=1", { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe("/preview/cinematic/?review=1");
  for (const name of ["/AGENTS.md", "/docs/LIFE_TIMELINE.md", "/docs/TECHNOLOGY_EVIDENCE.md", "/.git/config", "/experiments/cinematic-earth/src/main.js", `${prefix}src/data/journey.json`, `${prefix}missing.html`])
    expect((await request.get(name)).status()).toBe(404);
  const preview = await request.get(prefix);
  expect(preview.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});

test("nested preview fits phone/tablet/desktop and retains readable content without JavaScript", async ({ page, browser, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(prefix);
  await expect(page.locator("#play")).toBeEnabled();
  for (const [width, height] of [[375, 812], [390, 844], [440, 956], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator("#technology-trail-link")).toBeVisible();
    for (const link of await page.locator("header nav a").all()) {
      const box = await link.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  }
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto(new URL(prefix, baseURL).href);
  await expect(plain.locator("#headline")).toContainText("One World.");
  await plain.locator("#technology-text summary").click();
  await expect(plain.locator("#technology-text li")).toHaveCount(4);
  await expect(plain.locator("header nav a")).toHaveCount(2);
  await context.close();
});
