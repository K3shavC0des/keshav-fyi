import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const prefix = "/preview/cinematic/";
const report = JSON.parse(
  await readFile(
    new URL("../.build/parallel-build.json", import.meta.url),
    "utf8",
  ),
);
const digest = (body) => createHash("sha256").update(body).digest("hex");

test("root still serves the byte-identical existing homepage and assets, without preview links", async ({
  page,
  request,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("keshav-intro-seen", "1"),
  );
  const response = await page.goto("/");
  expect(digest(await response.body())).toBe(report.baseline["index.html"]);
  await expect(page.locator(".orbit-scene")).toBeVisible();
  await expect(page.locator("#headline")).toHaveCount(0);
  await expect(page.locator('a[href*="/preview/"]')).toHaveCount(0);
  for (const name of [
    "style.css",
    "orbit.js",
    "world-countries.json",
    "globe-fallback.png",
  ]) {
    const asset = await request.get(`/${name}`);
    expect(asset.status()).toBe(200);
    expect(digest(await asset.body())).toBe(report.baseline[name]);
  }
  expect(response.headers()["x-robots-tag"]).toBeUndefined();
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).not.toContain("/preview/");
});

test("nested Earth loads its own assets, controls, evidence and credits in both engines", async ({
  page,
}) => {
  const errors = [],
    failed = [],
    textures = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) failed.push(response.url());
    if (response.url().includes("textures/earth.jpg"))
      textures.push(new URL(response.url()).pathname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(prefix);
  await expect(page.locator("#play")).toBeEnabled();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-country-colors",
    "ready",
  );
  await page.locator("#explore-tools summary").click();
  await page.locator("#stop-select").selectOption("10");
  expect(await page.locator("#route-directions path:visible").count()).toBeGreaterThan(0);
  await page.locator("#stop-select").selectOption("0");
  await expect(page.locator("#route-directions")).toBeHidden();
  await page.locator("#explore-tools summary").click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex,nofollow",
  );
  expect([...new Set(textures)]).toEqual([`${prefix}textures/earth.jpg`]);
  await page.locator("#technology-trail-link").click();
  await expect(page.locator("#technology-text")).toHaveAttribute("open", "");
  await expect(page.locator("#technology-text li")).toHaveCount(4);
  await page.locator('footer a[href="./credits.html"]').click();
  await expect(page).toHaveURL(new RegExp(`${prefix}credits\\.html$`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex,nofollow",
  );
  await page.getByRole("link", { name: "← Earth preview" }).click();
  await expect(page).toHaveURL(new RegExp(`${prefix}$`));
  await expect(page.locator("#play")).toBeEnabled();
  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

test("existing and cinematic introductions keep independent session memory", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    sessionStorage.setItem("keshav-intro-seen", "1"),
  );
  await page.goto(prefix);
  await expect(page.locator("#skip")).toBeVisible();
  await page.locator("#skip").click();
  await expect(page.locator("#explore-summary")).toBeVisible();
  expect(
    await page.evaluate(() => ({
      existing: sessionStorage.getItem("keshav-intro-seen"),
      cinematic: sessionStorage.getItem("keshav-earth-intro-seen-v1"),
    })),
  ).toEqual({ existing: "1", cinematic: "1" });
  await page.goto("/");
  await expect(page.locator(".orbit-scene")).toBeVisible();
  await page.goto(prefix);
  await expect(page.locator("#play")).toBeEnabled();
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "explore",
  );
});

test("direct links redirect to the directory index, and private/source paths stay unavailable", async ({
  request,
}) => {
  const redirect = await request.get("/preview/cinematic?review=1", {
    maxRedirects: 0,
  });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe("/preview/cinematic/?review=1");
  for (const name of [
    "/AGENTS.md",
    "/docs/LIFE_TIMELINE.md",
    "/docs/TECHNOLOGY_EVIDENCE.md",
    "/.git/config",
    "/experiments/cinematic-earth/src/main.js",
    `${prefix}src/data/journey.json`,
    `${prefix}missing.html`,
  ])
    expect((await request.get(name)).status()).toBe(404);
  const preview = await request.get(prefix);
  expect(preview.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});

test("nested preview fits phone/tablet/desktop and retains readable content without JavaScript", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(prefix);
  await expect(page.locator("#play")).toBeEnabled();
  for (const [width, height] of [
    [375, 812],
    [390, 844],
    [440, 956],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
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
  await plain.setViewportSize({ width: 390, height: 844 });
  for (const card of await plain.locator(".current-card").all()) {
    await expect(card.locator(".current-kind")).toBeVisible();
    await expect(card).not.toHaveAttribute("inert");
  }
  await context.close();
});

test("cinematic cards match production content, colors and dimensions across device sizes", async ({
  page, context,
}) => {
  await context.addInitScript(() => {
    sessionStorage.setItem("keshav-intro-seen", "1");
    sessionStorage.setItem("keshav-earth-intro-seen-v1", "1");
  });
  const original = await context.newPage();
  await original.emulateMedia({ reducedMotion: "no-preference" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await original.goto("/");
  await page.goto(prefix);
  await expect(page.locator(".card-position")).toHaveCount(3);
  const inspect = (p) => p.locator(".current-card").evaluateAll((cards) => {
    const properties = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "color", "backgroundImage", "backgroundColor", "borderColor", "borderRadius", "padding", "gap", "transitionDuration", "transform", "touchAction"];
    const style = (node) => Object.fromEntries(properties.map((key) => [key, getComputedStyle(node)[key]]));
    return cards.map((card) => ({
      html: card.innerHTML, href: card.href, width: card.offsetWidth, height: card.offsetHeight,
      inert: card.inert, style: style(card),
      children: [...card.querySelectorAll(".current-kind, p, .current-icon, .card-position, .card-swipe-cue")].map(style),
    }));
  });
  for (const [width, height] of [[375,812],[390,844],[393,852],[402,874],[414,896],[440,956],[768,1024],[1024,768],[1280,720],[1366,768],[1536,864],[1920,1080]]) {
    await original.setViewportSize({width,height});
    await page.setViewportSize({width,height});
    // Let media-query change listeners settle before measuring the stack.
    for (const p of [original,page]) await p.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await Promise.all([...document.querySelectorAll(".current-card")].flatMap(card => card.getAnimations()).map(a=>a.finished.catch(()=>{})));
    });
    expect(await inspect(page), `production parity at ${width}×${height}`).toEqual(await inspect(original));
    const heading = p => p.locator(".current-heading h2").evaluate(node => ({
      height:node.offsetHeight,font:getComputedStyle(node).font,
      spanFont:getComputedStyle(node.querySelector("span")).font,
      spanMargin:getComputedStyle(node.querySelector("span")).margin,
    }));
    expect(await heading(page)).toEqual(await heading(original));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await original.close();
});

test("mobile production stack swaps in all four directions and keeps links accessible", async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(() => sessionStorage.setItem("keshav-earth-intro-seen-v1", "1"));
  await page.goto(prefix);
  await page.locator("#pursuits").scrollIntoViewIfNeeded();
  const swipe = (dx,dy) => page.locator(".current-grid").evaluate((row,{dx,dy}) => {
    const dispatch=(name,x,y)=>{const event=new Event(name,{bubbles:true});Object.defineProperties(event,{touches:{value:[{clientX:x,clientY:y}]},changedTouches:{value:[{clientX:x,clientY:y}]}});row.dispatchEvent(event);};
    dispatch("touchstart",200,300);dispatch("touchend",200+dx,300+dy);
    // A release-generated click during the toss must not follow the card link.
    row.querySelector(".is-front").dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));
  },{dx,dy});
  for (const [dx,dy,index] of [[-100,0,1],[0,-100,2],[100,0,1],[0,100,0]]) {
    await swipe(dx,dy);
    await expect(page.locator(".current-card.is-front .card-position")).toHaveText(`${index+1} of 3`);
    await expect(page.locator(".current-card[inert]")).toHaveCount(2);
    await expect(page).toHaveURL(new RegExp(`${prefix}$`));
  }
  await page.getByRole("button",{name:"Show AI & ML Research"}).click();
  await expect(page.locator(".current-straight")).not.toHaveAttribute("inert");
  await page.route("https://portfolio.keshav.fyi/research.html",route=>route.fulfill({contentType:"text/html",body:"<h1>Research</h1>"}));
  await page.waitForTimeout(400); // Production controller suppresses synthetic release clicks for 350 ms.
  await page.locator(".current-straight").click();
  await expect(page).toHaveURL("https://portfolio.keshav.fyi/research.html");
});

test("opening punchline fits a single line on phones, tablets and laptops", async ({page}) => {
  await page.clock.install();
  await page.goto(prefix);
  for (const [width,height] of [[320,812],[375,812],[390,844],[440,956],[768,1024],[1024,768],[1536,864],[1920,1080]]) {
    await page.setViewportSize({width,height});
    const result=await page.locator("#headline").evaluate(node=>{
      const range=document.createRange();range.selectNodeContents(node);
      const rects=[...range.getClientRects()].filter(r=>r.width>0);
      return {lines:new Set(rects.map(r=>Math.round(r.top))).size, fits:rects.every(r=>r.left>=0&&r.right<=innerWidth),size:getComputedStyle(node).fontSize};
    });
    expect(result.lines, `${width}px ${result.size}`).toBe(1);
    expect(result.fits).toBe(true);
  }
});
