import { test, expect } from "@playwright/test";
const ready = async (page) => {
  await page.goto("/");
  await expect(page.locator("#play")).toBeEnabled();
  await expect(page.locator("canvas")).toBeVisible();
};

for (const [width, height] of [[390, 664], [768, 1024], [1536, 864]]) {
  test(`identity docks under the brand with the headline fade at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height});
    await page.clock.install();
    await ready(page);
    const read = () => page.evaluate(() => {
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return {left:r.left, top:r.top, right:r.right, bottom:r.bottom};
      };
      return {identity:rect('.identity-line'), brand:rect('.brand'), headline:rect('#headline'),
        opacity:Number(getComputedStyle(document.querySelector('.opening-heading')).opacity)};
    });
    const opening = await read();
    expect(opening.identity.top).toBeGreaterThan(opening.headline.bottom);
    await page.clock.runFor(2450);
    // Inspect native CSS transitions directly: Playwright's fake clock controls
    // the journey timeline, but does not advance compositor CSS animations.
    const transitions = await page.evaluate(() => {
      const identity = document.querySelector('.identity-line');
      const heading = document.querySelector('.opening-heading');
      const items = document.getAnimations().filter(a =>
        (a.effect.target === identity && a.transitionProperty === 'transform') ||
        (a.effect.target === heading && a.transitionProperty === 'opacity'));
      for (const a of items) { a.pause(); a.currentTime = 325; }
      return items.map(a => ({property:a.transitionProperty, duration:a.effect.getTiming().duration, start:a.startTime}));
    });
    expect(transitions.map(a=>a.property).sort()).toEqual(['opacity','transform']);
    expect(transitions.every(a=>a.duration===650)).toBe(true);
    const middle = await read();
    expect(middle.identity.top).toBeLessThan(opening.identity.top);
    expect(middle.identity.top).toBeGreaterThan(opening.brand.bottom + 4);
    expect(middle.opacity).toBeGreaterThan(0);
    expect(middle.opacity).toBeLessThan(1);
    await page.evaluate(() => {
      for (const node of document.querySelectorAll('.identity-line,.opening-heading'))
        for (const a of node.getAnimations()) a.finish();
    });
    const docked = await read();
    expect(docked.identity.top - docked.brand.bottom).toBeCloseTo(4, 0);
    expect(docked.identity.left).toBeCloseTo(docked.brand.left, 0);
    expect(docked.opacity).toBe(0);
    await page.getByRole('button',{name:/Skip to explore/}).click();
    await page.getByRole('button',{name:/Replay introduction/}).click();
    await expect(page.locator('.experience')).toHaveAttribute('data-phase','opening');
    await page.evaluate(() => {
      for (const node of document.querySelectorAll('.identity-line,.opening-heading'))
        for (const a of node.getAnimations()) a.finish();
    });
    const replay = await read();
    expect(replay.identity.top).toBeCloseTo(opening.identity.top, 0);
    expect(replay.opacity).toBe(1);
  });
}

test("final map keeps the four requested city names clear of each other and controls", async ({page}) => {
  await page.clock.install();
  await ready(page);
  await page.clock.runFor(24500);
  for(const [width,height] of [[320,600],[375,600],[390,664],[390,844],[440,956],[768,1024],[1024,768],[1280,720],[1536,864],[1920,1080]]) {
    await page.setViewportSize({width,height});
    await expect.poll(() => page.locator('canvas').evaluate(canvas => {
      const r=canvas.getBoundingClientRect();
      const ratio=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2400000/(r.width*r.height)));
      return Math.abs(canvas.width-Math.floor(r.width*ratio))<=1 && Math.abs(canvas.height-Math.floor(r.height*ratio))<=1;
    })).toBe(true);
    const names=["kingston","franklin","cranston","mississauga"];
    for(const id of names) {
      const label=page.locator(`.city-label[data-city="${id}"]`);
      await expect(label,`${id} at ${width}×${height}`).toBeVisible();
    }
    const {boxes,blocked}=await page.evaluate(ids=>{
      const rect=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
      return {boxes:ids.map(id=>rect(document.querySelector(`.city-label[data-city="${id}"]`))),blocked:[...document.querySelectorAll('header,.earth-panel')].map(rect)};
    },names);
    const overlap=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
    for(let i=0;i<boxes.length;i++) {
      expect(boxes[i].x).toBeGreaterThanOrEqual(0);
      expect(boxes[i].x+boxes[i].width).toBeLessThanOrEqual(width);
      expect(blocked.some(b=>overlap(boxes[i],b)),`controls at ${width}px`).toBe(false);
      expect(boxes.slice(i+1).some(b=>overlap(boxes[i],b)),`names at ${width}px`).toBe(false);
    }
  }
});

test("Mississauga fades in during approach and is readable before the line reaches it", async ({page}) => {
  await page.setViewportSize({width:390,height:664});
  await page.clock.install();
  await ready(page);
  const label=page.locator('.city-label[data-city="mississauga"]');
  await page.clock.runFor(17000);
  await expect(label).toBeHidden();
  await page.clock.runFor(300);
  await expect(label).toBeVisible();
  const middle=await label.evaluate(node=>Number(node.style.opacity));
  expect(middle).toBeGreaterThan(0);
  expect(middle).toBeLessThan(1);
  await expect(label).toHaveAttribute("data-approaching","true");
  await page.clock.runFor(350);
  await expect(label).toHaveCSS("opacity","1");
  await expect(label).toHaveAttribute("data-approaching","true");
  const box=await label.boundingBox();
  expect(box.width).toBe(112);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x+box.width).toBeLessThanOrEqual(390);
  await page.clock.runFor(650);
  await expect(label).toHaveCSS("opacity","1");
  await expect(label).toHaveAttribute("data-approaching","false");
});

test("Patna to Pune is the first journey, with an honest relative date and no wider city tag", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.clock.install();
  await ready(page);
  await page.clock.runFor(5100);
  const pune = page.locator('.city-label[data-city="pune"]');
  await expect(pune).toBeVisible();
  await expect(pune.locator('.city-year')).toHaveText("After birth");
  expect((await pune.boundingBox()).width).toBe(112);
  await expect(page.locator('#route-directions')).toBeHidden();
  await page.getByRole('button',{name:/Skip to explore/}).click();
  await page.locator('#explore-tools summary').click();
  await page.locator('#stop-select').selectOption("1");
  await expect(page.locator('#view-name')).toHaveText("Pune");
  await expect(page.locator('#journey-note')).toContainText("a few months after birth");
  await expect(page.locator('#stop-count')).toHaveText("2 / 13");
  await page.locator('#journey-text summary').click();
  const entries = page.locator('#journey-text li');
  await expect(entries).toHaveCount(13);
  await expect(entries.nth(0)).toContainText("Patna");
  await expect(entries.nth(1)).toContainText("Pune");
  await expect(entries.nth(1)).toContainText("A few months after birth");
  await expect(entries.nth(2)).toContainText("Atlanta");
});

test("direction arrows appear on North America, disappear at India, and follow the Places layer", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.clock.install();
  await ready(page);
  await expect(page.locator("#route-directions")).toBeHidden();
  await page.clock.runFor(10100);
  await expect(page.locator("#route-directions")).toBeVisible();
  expect(await page.locator("#route-directions path:visible").count()).toBeGreaterThan(0);
  await page.clock.runFor(4900);
  await expect(page.locator("#route-directions")).toBeHidden();
  await page.clock.runFor(5500);
  expect(await page.locator("#route-directions path:visible").count()).toBeGreaterThan(0);
  await page.clock.runFor(4000);
  await expect(page.locator("#route-directions")).toBeVisible();
  const arrows=await page.locator("#route-directions path:visible").all();
  expect(arrows.length).toBeGreaterThan(0);
  for(const arrow of arrows) {
    const box=await arrow.boundingBox();
    expect(box.width).toBeLessThan(16);
    expect(box.height).toBeLessThan(16);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
  }
  await page.locator("#places-layer").click();
  await expect(page.locator("#route-directions")).toBeHidden();
  await page.locator("#places-layer").click();
  await expect(page.locator("#route-directions")).toBeVisible();
});

test("country colors use the official Indian outline and three flag palettes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-country-colors",
    "ready",
  );
  await expect(page.locator("#viewport")).toHaveAttribute("data-country-border","ready");
  const colors = await page.evaluate(async () => {
    const image = new Image();
    image.src = "/textures/country-flags.png";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const sample = (lon, lat) => [
      ...ctx.getImageData(
        Math.floor(((lon + 180) / 360) * canvas.width),
        Math.floor(((90 - lat) / 180) * canvas.height),
        1,
        1,
      ).data,
    ];
    return {
      north: sample(77.2, 31.1),
      middle: sample(85.13, 25.59),
      south: sample(78, 12),
      northernOutline: sample(74.3, 35.9),
      canadaRed: sample(-123, 55),
      canadaWhite: sample(-97, 50),
      usaRed: sample(-99, 33),
      usaWhite: sample(-99, 35),
      usaBlue: sample(-115, 45),
      alaska: sample(-150, 65),
      hawaii: sample(-155.6, 19.6),
      ocean: sample(55, 0),
    };
  });
  expect(colors.north[0]).toBeGreaterThan(240);
  expect(colors.north[1]).toBeGreaterThan(130);
  expect(colors.north[2]).toBeLessThan(80);
  expect(colors.middle.slice(0, 3)).toEqual([255, 255, 255]);
  expect(colors.south[1]).toBeGreaterThan(colors.south[0] * 3);
  expect(colors.northernOutline[3]).toBeGreaterThan(180);
  expect(colors.canadaRed.slice(0, 3)).toEqual([255, 0, 0]);
  expect(colors.canadaWhite.slice(0, 3)).toEqual([255, 255, 255]);
  // Canvas alpha premultiplication can round RGB by one channel value.
  colors.usaRed
    .slice(0, 3)
    .forEach((value, i) =>
      expect(Math.abs(value - [178, 34, 52][i])).toBeLessThanOrEqual(2),
    );
  expect(colors.usaWhite.slice(0, 3)).toEqual([255, 255, 255]);
  colors.usaBlue
    .slice(0, 3)
    .forEach((value, i) =>
      expect(Math.abs(value - [60, 59, 110][i])).toBeLessThanOrEqual(2),
    );
  expect(colors.alaska[3]).toBeGreaterThan(180);
  expect(colors.hawaii[3]).toBeGreaterThan(180);
  expect(colors.ocean[3]).toBe(0);
  const metadata = await (
    await page.request.get("/textures/country-flags.sources.json")
  ).json();
  expect(metadata.india.source).toBe(
    "https://surveyofindia.gov.in/documents/Outline_of_India.rar",
  );
  expect(metadata.india.verticesRasterized).toBe(630381);
});

test("city labels retain the four final regional names while distant names fade", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await ready(page);
  await expect(page.locator("#city-labels")).toBeHidden();
  await page.clock.runFor(3500);
  await expect(page.locator('.city-label[data-city="patna"]')).toBeVisible();
  await expect(page.locator('.city-label[data-city="patna"]')).toContainText(
    "Bharat",
  );
  await page.clock.runFor(19500);
  await expect(page.locator('.city-label[data-city="kingston"]')).toBeVisible();
  await page.clock.runFor(1600);
  await expect(page.locator(".experience")).toHaveAttribute(
    "data-phase",
    "explore",
  );
  await expect(page.locator('.city-label[data-city="kingston"]')).toContainText(
    "Canada",
  );
  await expect(
    page.locator('.city-label[data-city="kingston"]'),
  ).toHaveAttribute("data-destination", "true");
  await expect(
    page.locator('.city-label:not([data-city="kingston"]):visible'),
  ).toHaveCount(3);
  const box = await page
    .locator('.city-label[data-city="kingston"]')
    .boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});

test("all three proof cards are readable and the whole card opens its evidence", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await page.locator(".continue").click();
  await expect(page.locator(".current-card")).toHaveCount(3);
  for (const card of await page.locator(".current-card").all()) {
    await expect(card).toBeVisible();
    await expect(card).not.toHaveAttribute("inert");
  }
  await expect(page.locator('.current-sarview')).toContainText(
    "Builds independently. Delivers collaboratively.",
  );
  await expect(page.locator('.current-straight')).toContainText(
    "ACM UIST poster accepted",
  );
  await expect(page.locator('.current-archery')).toContainText("Canada");
  await page.route("https://portfolio.keshav.fyi/projects.html", (route) =>
    route.fulfill({ body: "<h1>Projects</h1>", contentType: "text/html" }),
  );
  const card = page.locator('.current-sarview');
  const box = await card.boundingBox();
  await card.click({ position: { x: box.width - 15, y: box.height - 18 } });
  await expect(page).toHaveURL("https://portfolio.keshav.fyi/projects.html");
});

test("selected stops and chapters open the matching experience and evidence", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await page.locator("#explore-tools summary").click();
  await page.locator("#stop-select").selectOption("12");
  await expect(page.locator("#connection-link")).toHaveAttribute(
    "href",
    "#experience-independence",
  );
  await page.locator("#connection-link").click();
  await expect(page.locator("#experience-independence")).toHaveAttribute(
    "open",
    "",
  );
  await expect(page.locator("#experience-independence")).toBeFocused();
  await expect(page.locator("#experience-independence")).toContainText(
    "Queen’s",
  );
  await page.locator("#story-text summary").click();
  await page
    .locator('#story-text a[data-experience="curiosity"]')
    .first()
    .click();
  await expect(page.locator("#experience-curiosity")).toHaveAttribute(
    "open",
    "",
  );
  await expect(page.locator("#experience-curiosity nav a")).toHaveAttribute(
    "href",
    "https://portfolio.keshav.fyi/research.html",
  );
});

test("country-overlay failure preserves the Earth and no-JavaScript retains cards and connections", async ({
  page,
  browser,
}) => {
  await page.route("**/textures/country-flags.png*", (route) => route.abort());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-country-colors",
    "unavailable",
  );
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto("http://127.0.0.1:5173/");
  await expect(plain.locator(".current-card")).toHaveCount(3);
  await expect(plain.locator(".experience-connection")).toHaveCount(5);
  await plain.locator("#experience-commitment summary").click();
  await expect(plain.locator("#experience-commitment")).toContainText(
    "Mississauga",
  );
  await context.close();
});

test("first continental context becomes a steady Atlanta-to-Canada close view", async ({
  page,
}) => {
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.clock.install();
  await ready(page);
  await page.clock.runFor(10100);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-framing",
    "north-america",
  );
  await page.clock.runFor(2500);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-framing",
    "corridor",
  );
  await expect(page.locator('.city-label[data-city="atlanta"]')).toBeVisible();
  await page.clock.runFor(2400);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-framing",
    "world",
  );
  await page.clock.runFor(3500);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-framing",
    "corridor",
  );
  await page.clock.runFor(2000);
  await expect(page.locator("#viewport")).toHaveAttribute("data-framing", "new-england");
  await expect(page.locator('.city-label[data-city="franklin"]')).toBeVisible();
  await expect(page.locator('.city-label[data-city="cranston"]')).toBeVisible();
  await page.clock.runFor(4000);
  await expect(page.locator("#viewport")).toHaveAttribute(
    "data-framing",
    "destination-region",
  );
  await expect(page.locator('.city-label[data-city="kingston"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("iPhone viewport really zooms into North America and separates dated New England labels", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: {width:390,height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true,
  });
  try {
    const page = await context.newPage();
    await page.clock.install();
    await ready(page);
    const coverage = () => page.locator("canvas").evaluate(canvas => {
      const gl=canvas.getContext("webgl2"), pixels=new Uint8Array(canvas.width*canvas.height*4);
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let solid=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>240)solid++;
      return solid/(canvas.width*canvas.height);
    });
    await page.clock.runFor(10100);
    const wide=await coverage();
    await page.clock.runFor(2500);
    const close=await coverage();
    expect(wide).toBeLessThan(0.5);
    expect(close).toBeGreaterThan(0.9);
    expect(close).toBeGreaterThan(wide*2);
    // Emulate Safari/Chrome bars taking more vertical space mid-playback.
    await page.setViewportSize({width:390,height:664});
    await page.clock.runFor(50);
    await expect(page.locator("#viewport")).toHaveAttribute("data-framing","corridor");
    expect(await coverage()).toBeGreaterThan(0.9);
    await page.clock.runFor(7850);
    await expect(page.locator("#viewport")).toHaveAttribute("data-framing","new-england");
    const cranston=page.locator('.city-label[data-city="cranston"]');
    const franklin=page.locator('.city-label[data-city="franklin"]');
    for(const label of [cranston,franklin]) {
      await expect(label).toBeVisible();
      expect((await label.boundingBox()).width).toBe(112);
      expect(await label.evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
    }
    await expect(cranston.locator(":scope > :first-child")).toHaveText("2014");
    await expect(franklin.locator(":scope > :first-child")).toHaveText("2024");
    const separation=await page.locator("#city-labels").evaluate(labels=>{
      const point=id=>labels.querySelector(`path[data-city="${id}"]`).getAttribute("d").match(/^M([\d.-]+),([\d.-]+)/).slice(1).map(Number);
      const a=point("cranston"),b=point("franklin");return Math.hypot(a[0]-b[0],a[1]-b[1]);
    });
    expect(separation).toBeGreaterThan(70);
    const a=await cranston.boundingBox(),b=await franklin.boundingBox();
    expect(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y).toBe(true);
    await page.clock.runFor(4100);
    await expect(page.locator("#viewport")).toHaveAttribute("data-framing","destination-region");
    await expect(page.locator('.city-label[data-city="kingston"]')).toBeVisible();
  } finally {await context.close();}
});
