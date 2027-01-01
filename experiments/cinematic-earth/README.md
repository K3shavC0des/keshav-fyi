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

- A 24-second opening and eight-chapter introduction leads to an interactive overview. Skip, pause and professional links remain available. Returning visits use an independent session flag; replay is explicit.
- The optional 46.1-second geographic tour exposes all 12 relocation stops. Separate archery and technology timelines connect interests to existing portfolio evidence.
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
