# Cinematic Earth preview

An experimental, vanilla JavaScript/Three.js landing page for Keshav.fyi. The existing homepage stays at `/`; this design preview is packaged at `/preview/cinematic/`. It is unlinked from the homepage and sitemap, and both preview HTML pages include `noindex,nofollow`. Anyone with the URL can open it.

## Development

Use Node.js 22 LTS (22.12 or newer within the 22 release line).

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173/. For an intentional review on a phone on the same trusted Wi-Fi, run `npm run dev -- --host 0.0.0.0` and use the computer's LAN IP. Stop the server when finished.

```sh
npm run build
npm run preview
npm run test:unit
node node_modules/playwright/cli.js install webkit
npm test
```

Browser tests use installed Google Chrome and Playwright WebKit. These checks do not replace physical-device performance testing.

## Combined-site preview

From the repository root:

```sh
npm run build:preview
npm run preview:site
npm run test:preview
```

The combined server uses http://127.0.0.1:5175/: the existing homepage is `/`, and this experiment is `/preview/cinematic/`. The build verifies that every original website output file remains byte-identical before adding the preview. Rebuild after source changes to refresh the combined server. The regular Vite development server remains independent.

## Experience and architecture

- A 24-second opening and eight-chapter introduction leads to an interactive overview. The complete opening headline stays on one fluidly sized line. As it fades, the identity line rises beneath the fixed header brand in the same 650 ms handoff. Its destination follows the actual brand/nav bounds, including viewport changes; replay restores the opening position, and reduced motion docks immediately. Skip, pause and professional links remain available. Returning visits use an independent session flag; replay is explicit.
- The optional 49.2-second geographic tour exposes all 13 relocation stops, starting Patna → Pune → Atlanta. The first Pune journey was a few months after birth; its exact calendar date remains unconfirmed. The 24-second introduction includes that first journey in its opening chapter. Separate archery and technology timelines connect interests to existing portfolio evidence.
- The first North American appearance briefly shows the continent, then eases into the Atlanta–New England–southern Ontario corridor. Later North American chapters retain that regional focus; Bharat chapters return to the wider Earth. Explicit stop selection goes directly to the relevant view. Portrait and landscape use the same regional lens, with camera distance fitted to the viewport. Franklin's arrival moves closer to New England so Franklin and Cranston can be read separately. The ending then settles into a padded regional view showing Kingston, Franklin, Cranston and Mississauga together. Its camera distance fits those four city anchors, rather than retaining the extreme local zoom. Dots, targets and route thickness compensate for the closer framing. Travel lines have a stronger blue stroke; the Bharat–Canada connection remains visible in the regional view.
- Small direction arrows appear on visible blue journey lines when the camera faces North America, including manual rotation. They point along actual travel toward the destination, hide at India, and follow the Places layer. Fixed-size SVG heads reuse the render cycle and sampled route curves without adding GPU draw calls or an independent animation loop.
- A thin warm-gold Canada–USA border with a dark edge separates the flag fills. It uses the shared edges of the existing Natural Earth outlines, including Alaska, and stays a fixed screen-pixel width at both regional and close-up scales. It follows the actual textured Earth surface and is depth-occluded on the far side. Two lightweight line passes use Three.js's existing line add-ons; no extra animation loop or texture is added. Re-extract the data with `node tools/prepare-canada-us-border.mjs` after reviewing any source-outline change.
- One Three.js scene/camera owner, OrbitControls for rotation, precomputed routes and lightweight atmosphere. No terrain geometry, 3D cities, narration or post-processing.
- Idle/hidden rendering stops. Pixel ratio is capped at 1.5 and the backing canvas at 2.4 million pixels. Reduced motion starts still; unavailable WebGL/textures preserve readable HTML and navigation.
- JSON in `src/data/` supplies limited preview content and build-time HTML timelines. Geographic markers use city-centre reference coordinates; early years remain approximate. Private authoring documents are not build inputs.
- Vite, Three.js and Playwright versions are pinned in the package/lockfile. The current renderer bundle exceeds Vite's 500 kB warning threshold; further loading/performance refinement remains planned.

## Imagery and licences

`public/textures/earth.jpg` is a locally compressed, 1440×720 shaded-relief reference texture from NASA 3D Resources, **Earth (A)**. It is not live satellite imagery and has no political borders.

- [NASA Earth (A) source](https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures/Earth%20(A))
- [NASA asset repository and usage information](https://github.com/nasa/NASA-3D-Resources)
- [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)

No NASA endorsement is implied. Three.js and Vite are MIT licensed; Playwright is Apache-2.0. Additional geographic references appear in `credits.html`. Keep licence notices and credits with the preview.

## Evidence and country/arrival preview

The three pursuit cards reuse the production homepage's exact HTML and four-direction mobile swipe controller through the build-time adapter `tools/homepage-highlights.mjs`. `src/homepage-cards.css` preserves the production card styles, fonts, tokens and responsive widths: a playing-card stack below 768 px and three columns on larger screens. Counters, gesture cues, selection dots, wording, icons and destination links match the existing homepage. Cross-page browser checks compare all card dimensions and computed styles across phone, tablet and desktop sizes; keep these checks when updating the copied CSS. The adapter reads only public homepage inputs and does not modify them. With JavaScript unavailable, all three links remain expanded and readable.

Native experience disclosures still connect collaboration, curiosity, adaptability, commitment and independence to concrete work. Journey-stop and chapter links open the corresponding experience. These disclosures remain independent of the production card controller.

India uses Survey of India's official international-boundary vector download, including its supplied coordinate-system definition. An offline rasterizer reprojects and draws all 630,381 outline vertices and 1,152 rings into the local 2048×1024 `country-flags.png` overlay (about 93 kB). Canada and the USA use the existing public-domain Natural Earth outlines. The USA has a stars-and-stripes treatment across the contiguous states, Alaska and Hawaii. The flag colors are composed onto the Earth texture once, without extra globe geometry or per-frame boundary processing. Sources, source hash and usage information accompany the texture and appear in the existing Credits page. Rebuilding the optional overlay requires extracted SoI files plus Pillow/pyproj and `tools/prepare-country-overlay.py`; these are offline tools, not application or CI dependencies.

Arrived cities have a single, clock-driven 800 ms dot pulse and a label showing first arrival year, city and country. Labels remain 112 px wide, with a taller 48 px box for the year row. Approximate early years retain their `c.` qualifier; Pune's first tag uses “After birth” rather than an invented year, with “A few months after birth” in the readable timeline. Repeat visits reuse the marker and retain that city's starting date label. City and travel-cursor dots use dark olive army green (#4B5320), a visual palette choice. Labels avoid controls, each other and the back of Earth. During the finale, the distant names dissolve while the four regional names remain readable; Kingston retains its destination highlight. The four-city list is configured on the final chapter. Very small phone layouts use two label columns and leader lines above the controls. The introduction remains 24 seconds; Franklin arrives earlier within its existing chapter for a short close-up hold, and Kingston arrives early enough in the final chapter for its pulse and the name dissolve to finish. Reduced motion disables pulses; reverse seeking reconstructs the state. The existing pixel budget remains; the first domestic journey adds one lightweight tube to the route set.

New destination labels fade in during approach, starting up to 1.1 seconds before the first arrival and reaching full opacity after 450 ms. This makes Mississauga readable before the eased route looks complete. Incoming destinations have placement priority over older labels. The label reveal uses the existing playback clock; dots become visited and pulse only at the actual arrival. Pause, replay and reverse seeking reconstruct the same state without new animation timers.
