# Keshav.fyi

Personal umbrella website for Keshav Kumar. The separate portfolio remains at https://portfolio.keshav.fyi/.

## Local preview

Requires Node.js 22 or later. The existing homepage alone needs no dependency installation.

```sh
npm run dev
```

Open http://127.0.0.1:4321. Rebuild with `npm run build` after source edits, or restart the server. The server serves the generated `dist/` folder.

## Source

- `src/index.html`: page layout, navigation, contact links and metadata.
- `src/content.mjs`: destination cards and optional featured work.
- `public/style.css`: responsive layout, themes and interactive artwork styles.
- `public/theme.js`: wide menu slider; 65% travel commits a theme change on release.
- `public/orbit.js`: mouse/touch orbit controls and shaded rotating sphere.
- `build.mjs`: produces the static deployment in `dist/`.

Each load starts in dark mode. During a theme drag, colors blend continuously; the handle stays under pointer control until release. The orbit supports three rotations plus two translations without visible instructions. Keyboard controls remain available.

All four destination cards are full-card links. Lab, Apps and Notes retain In development labels; their deployment has not been verified.

## GitHub Pages

The GitHub Pages workflow builds with Node.js 22, installs the isolated cinematic application's pinned dependencies, runs `npm run build:preview`, and uploads only `dist/`. The deployed artifact preserves the existing homepage at `/` and includes the unlisted design preview at [www.keshav.fyi/preview/cinematic/](https://www.keshav.fyi/preview/cinematic/). In repository Settings → Pages, the owner must select GitHub Actions as the publishing source. A private personal repository requires an eligible GitHub plan; otherwise the owner can choose to make it public.

Set the custom domain to `keshav.fyi` in Pages settings, configure the domain's DNS using GitHub's instructions, and enable HTTPS when available. Preserve the portfolio subdomain and all email records. Merely pushing code does not configure a custom domain.

The generated assets use root-relative URLs, so the intended deployment is the custom-domain root. A default github.io repository subpath needs an asset-path adaptation for preview.

## Verification

Build, JavaScript syntax, generated links, and simulated interaction checks were run during development. Visual browser review and accessibility/performance audits remain outstanding. Review the site before final domain launch.

## Globe geography

The orbit center is now a country-outlined globe, initially facing North America with Canada highlighted. It uses locally bundled Natural Earth 1:110m country data (177 features; coordinates rounded to two decimal places). Major countries are labeled, and the identity is positioned over Canada beside an approximate Kingston, Ontario marker. All geometry rotates with the globe. The map palette responds to light/dark themes and the live theme slider. Source and public-domain information are in `public/world-map-source.txt`.

## Coming-soon destinations

Lab, Apps and Notes now open local `/lab/`, `/apps/` and `/notes/` pages. The build creates a directory index for each from `src/coming-soon.html`, reusing the homepage navigation and footer. They share the light/dark slider and offer a Back to home link. The orbit uses these local routes until the future destinations are launched. The slider's visible help tooltip has been removed on both sites.

The build now versions CSS, JavaScript, map data and the globe fallback image by content hash to avoid stale browser assets. The center displays a bundled globe preview immediately; the rotating canvas replaces it only after country data has loaded successfully. A failed map request keeps the globe image visible instead of reverting to a plain sphere.

## Coming-soon glass transition

The three placeholder pages wait four seconds, break into triangular fragments for three seconds, show black for one second, then return to `/`. The effect uses one viewport snapshot and one bounded animation canvas. A locally bundled html2canvas 1.4.1 capture library (MIT; license in public/vendor) creates the snapshot. Escape stops it and restores the page; interacting with a navigation link or theme control, leaving the tab, or resizing the layout also cancels it. Reduced motion keeps the page static during the motion interval before the final black transition. The homepage never runs this sequence.

Current transition timing: four seconds unchanged, six seconds of glass fragments, two seconds black, then home (12 seconds total).

Mobile glass rendering now uses one animation canvas rather than hundreds of DOM snapshots. Capture and output bitmaps are each capped at 1.5 megapixels and released after the effect. Address-bar height changes do not cancel playback; real layout-width changes still do. A local drawing fallback handles unsupported capture styles without reloading the page. Timing remains four seconds intact, six seconds breaking, and two seconds black before returning home. Reduced-motion preferences are respected.


## Responsive personal site

The approved responsive design uses a dark opening theme, white/blue headings, compact mobile navigation, and the shared footer message: “Open to software engineering internships and AI/ML research.” Theme changes apply to the current page; opening or reloading starts dark. No DNS or email records are modified by the source changes.


## Latest approved interface update

Pages open dark. Appearance is now a subtle footer control with Dark/Light choices for the current page. The main site, portfolio and Apps use the same mobile side panel, with yellow rectangular framing around blue menu highlights, including touch/mouse presses and focus.

The hero buttons and extra university/location line are removed. Interest links lead to Apps, the XR project anchor and Archery. The about heading uses the available width without a forced line break.


## Parallel cinematic preview

The current homepage remains the default. The redesigned page is packaged separately at `/preview/cinematic/`, without adding a link to the homepage, navigation or sitemap. Both preview HTML pages carry `noindex,nofollow`. This is an unlisted public URL, not access control. Private project notes and application source are excluded from the built site.

From the repository root using Node 22 LTS:

```sh
npm ci --prefix experiments/cinematic-earth
npm run build:preview
npm run preview:site
```

Open http://127.0.0.1:5175/ for the existing homepage and http://127.0.0.1:5175/preview/cinematic/ for the redesign. For an intentional review on a phone on the same trusted Wi-Fi, use `npm run preview:site -- --host 0.0.0.0` and substitute the computer's LAN IP. Stop the server with Ctrl+C. The Node 22 wrapper used on this iMac is `npm exec --yes --package=node@22 --call 'npm run build:preview'` (likewise for other commands).

`scripts/build-preview.mjs` builds the existing static site from only its original public inputs in a temporary workspace, then builds the cinematic app with `/preview/cinematic/` as its asset base. It checks SHA-256 hashes of every existing output file before assembling the combined artifact in `dist/`. The report stays in the experiment's ignored `.build/` directory. The original `build.mjs`, homepage templates and public assets are unchanged. `npm run build` still builds the existing site alone; `npm run build:preview` creates a clean combined artifact. Because the original builder does not clean stale generated output, use the combined command when testing the parallel arrangement.

With the combined server running, `npm run test:preview` runs Chrome and Playwright WebKit checks for the default homepage, nested assets/credits, independent intro-session memory, redirects, content isolation, phone/tablet/desktop layouts and no-JavaScript content. The regular experiment dev server/tests remain independent on 5173. A public preview release and any eventual homepage swap require separate explicit approval; preparing this branch does not publish it.
