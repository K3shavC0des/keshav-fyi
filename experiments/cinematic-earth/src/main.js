import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import "virtual:homepage-card-controller";
import {
  locations,
  stops,
  DURATION,
  ease,
  snapshotAt,
  arrivalTime,
} from "./journey.js";
import { unit } from "./geo.js";
import { createRoutes } from "./routes.js";
import {
  storyAt,
  STORY_DURATION,
  OPENING_DURATION,
  chapters,
} from "./story.js";
import { archeryAt } from "./archery.js";
import { createArcheryMarkers } from "./archery-markers.js";
import { markerStateAt } from "./marker-state.js";
import { createCityLabels } from "./city-labels.js";
import { createRouteDirections } from "./route-directions.js";
import { createCountryBorder } from "./country-border.js";
import { connectionForStop } from "./connections.js";
import { cameraFramingAt, OVERVIEW_FOV } from "./camera-framing.js";

const $ = (id) => document.getElementById(id);
const viewport = $("viewport"),
  play = $("play"),
  skip = $("skip");
const progress = $("progress"),
  stopSelect = $("stop-select");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const siteHeader = document.querySelector("header");
const identityLine = document.querySelector(".identity-line");
function fitIdentityDock() {
  const brand = siteHeader.querySelector(".brand").getBoundingClientRect();
  const slot = $("identity-slot").getBoundingClientRect();
  const header = siteHeader.getBoundingClientRect();
  const width = identityLine.getBoundingClientRect().width;
  let dock = brand.bottom + 4;
  for (const link of siteHeader.querySelectorAll("nav a")) {
    const range = document.createRange();
    range.selectNodeContents(link);
    const rects = link.classList.contains("resume")
      ? [link.getBoundingClientRect()] : [...range.getClientRects()];
    for (const r of rects)
      if (brand.left < r.right && brand.left + width > r.left)
        dock = Math.max(dock, r.bottom + 4);
  }
  siteHeader.style.setProperty("--identity-left", `${brand.left - header.left}px`);
  siteHeader.style.setProperty("--identity-open-y", `${slot.top - header.top}px`);
  siteHeader.style.setProperty("--identity-dock-y", `${dock - header.top}px`);
}
const textureURL = `${import.meta.env.BASE_URL}textures/earth.jpg`;
const events = new AbortController();
const on = (target, type, handler) =>
  target.addEventListener(type, handler, { signal: events.signal });
let renderer,
  scene,
  camera,
  controls,
  earth,
  atmosphere,
  sunlight,
  observer,
  routes,
  archeryMarkers,
  cityLabels,
  routeDirections,
  countryBorder,
  lastSnapshot;
function resizeOverlays() {
  cityLabels?.resize();
  routeDirections?.resize();
}
let frame = 0,
  lastTime = 0,
  elapsed = 0,
  selected = -1,
  zoomScale = 1;
let ready = false,
  disposed = false,
  fallbackMode = false,
  interacted = false,
  state = "loading";
let tour = "intro",
  lastChapter = -1,
  captionAnimation;
const INTRO_KEY = "keshav-earth-intro-seen-v1";
function introSeen() {
  try {
    return sessionStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}
function rememberIntro() {
  try {
    sessionStorage.setItem(INTRO_KEY, "1");
  } catch {
    /* Storage must never block navigation. */
  }
}
const returning = introSeen();
if (returning) elapsed = STORY_DURATION;
let exploring = returning || motion.matches;
let lastPhase = "";
const experience = document.querySelector(".experience");
const tools = $("explore-tools");
const replay = $("replay-intro");
const duration = () => (tour === "intro" ? STORY_DURATION : DURATION);
let lastUIKey = "";
let cities = [];
let automaticCamera = true,
  frozenDistance = 0,
  skipContinentalContext = false,
  visualScale = 1,
  regionalFocus = 0,
  cameraVerticalOffset = -0.03;
const layerVisibility = { places: true, archery: true };
let lastArcheryLabel = "",
  lastLayerControls = "";
function updateLayers(snapshot) {
  const activity = archeryAt(snapshot);
  routes?.setVisible(layerVisibility.places);
  archeryMarkers?.update(activity, layerVisibility.archery, visualScale);
  const controlsKey = `${ready}:${layerVisibility.places}:${layerVisibility.archery}`;
  if (controlsKey !== lastLayerControls) {
    lastLayerControls = controlsKey;
    for (const name of ["places", "archery"]) {
      const button = document.getElementById(`${name}-layer`);
      button.disabled = !ready;
      button.setAttribute("aria-pressed", String(layerVisibility[name]));
    }
  }
  const key = `${activity.index}:${layerVisibility.archery}`;
  if (key !== lastArcheryLabel) {
    lastArcheryLabel = key;
    const label = document.getElementById("archery-status");
    label.hidden = !layerVisibility.archery;
    label.dataset.phase = activity.moment?.id ?? "not-started";
    label.textContent = activity.moment
      ? `${activity.moment.period} · ${activity.moment.status}`
      : "Archery begins in 2019.";
  }
}
const center = new THREE.Vector3(),
  resources = [];
function radius() {
  const halfFov = THREE.MathUtils.degToRad(OVERVIEW_FOV / 2);
  return (
    1.14 / Math.sin(Math.atan(Math.tan(halfFov) * Math.min(1, camera.aspect)))
  );
}
function frameProjection() {
  const width = viewport.clientWidth,
    height = Math.max(1, viewport.clientHeight);
  camera.setViewOffset(
    width,
    height,
    width > 650 ? -width * 0.17 * (1 - regionalFocus) : 0,
    height * cameraVerticalOffset,
    width,
    height,
  );
  camera.updateProjectionMatrix();
}
function closeScale() {
  return viewport.clientWidth <= 650 ? 0.72 : 0.8;
}
function cinematicScale(t) {
  return THREE.MathUtils.lerp(
    closeScale(),
    1,
    ease(
      THREE.MathUtils.clamp(
        (t - (tour === "intro" ? 0.8 : 0.88)) / (tour === "intro" ? 0.2 : 0.12),
        0,
        1,
      ),
    ),
  );
}
function pixelRatio(w, h) {
  return Math.min(
    devicePixelRatio || 1,
    1.5,
    Math.sqrt(2400000 / Math.max(w * h, 1)),
  );
}
function label(index) {
  if (selected === index) return;
  selected = index;
  const stop = stops[index],
    location = locations[stop.location];
  $("view-name").replaceChildren(document.createTextNode(location.name));
  if (location.localName) {
    const local = document.createElement("span");
    local.lang = "hi";
    local.textContent = location.localName;
    $("view-name").append(local);
  }
  $("view-year").textContent = stop.dateLabel;
  $("view-description").textContent = location.region;
  $("journey-note").textContent = stop.note;
  $("stop-count").textContent = `${index + 1} / ${stops.length}`;
  stopSelect.value = String(index);
  const connection = connectionForStop(index);
  $("connection-link").href = `#experience-${connection}`;
  $("connection-link").dataset.experience = connection;
}
function presentationPhase() {
  if (fallbackMode || exploring) return "explore";
  if (state === "loading") return "opening";
  if (state !== "cinematic" && state !== "paused") return "explore";
  return tour === "intro" && elapsed < OPENING_DURATION ? "opening" : "story";
}
function setPhase(phase) {
  if (lastPhase === phase) return;
  const previous = lastPhase;
  lastPhase = phase;
  experience.dataset.phase = phase;
  siteHeader.classList.toggle("identity-docked", phase !== "opening");
  $("story-caption").hidden = phase !== "story" || tour !== "intro";
  $("explore-summary").hidden =
    $("explore-layers").hidden =
    tools.hidden =
      phase !== "explore";
  document.querySelector(".continue").hidden = phase !== "explore";
  resizeOverlays(); // The expanded exploration panel changes label exclusions.
  if (
    phase === "story" &&
    tour === "intro" &&
    previous === "opening" &&
    !motion.matches
  ) {
    captionAnimation?.cancel();
    captionAnimation = $("story-caption").animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 400, easing: "ease-out" },
    );
  }
}
function syncUI() {
  progress.value = elapsed / duration();
  const phase = presentationPhase();
  setPhase(phase);
  const uiKey = `${state}:${selected}:${ready}:${tour}:${phase}:${tools.open}`;
  if (lastUIKey === uiKey) return;
  lastUIKey = uiKey;
  viewport.dataset.state = state;
  $("mode").textContent =
    state === "cinematic"
      ? "Guided journey"
      : state === "paused"
        ? "Paused"
        : fallbackMode
          ? "Static view"
          : "Explore freely";
  const action =
    state === "cinematic"
      ? "Pause journey"
      : state === "paused"
        ? "Resume journey"
        : elapsed === 0
          ? "Play journey"
          : "Replay journey";
  play.textContent = `${state === "cinematic" ? "Ⅱ" : state === "paused" || elapsed === 0 ? "▶" : "↻"} ${action.replace(" journey", "")}`;
  const accessibleAction =
    tour === "intro" ? action.replace("journey", "introduction") : action;
  play.setAttribute("aria-label", accessibleAction);
  $("tour-mode").textContent = `Play full journey · ${Math.round(DURATION / 1000)}s`;
  $("tour-mode").setAttribute("aria-label", "Play detailed journey");
  $("tour-mode").disabled = !ready;
  play.disabled = replay.disabled = !ready;
  skip.disabled = fallbackMode;
  play.hidden = phase === "explore" && !(state === "paused" && tools.open);
  skip.hidden = phase === "explore";
  replay.hidden = phase !== "explore";
  replay.setAttribute(
    "aria-label",
    elapsed === 0 ? "Play introduction" : "Replay introduction",
  );
  $("previous").disabled = selected <= 0;
  $("next").disabled = selected >= stops.length - 1;
  stopSelect.disabled = progress.disabled = false;
  progress.value = elapsed / duration();
  const stop = stops[Math.max(selected, 0)];
  progress.setAttribute(
    "aria-valuetext",
    `${stop.dateLabel}, ${locations[stop.location].name}, stop ${selected + 1} of ${stops.length}`,
  );
}
function present(moveCamera = true) {
  const snapshot = tour === "intro" ? storyAt(elapsed) : snapshotAt(elapsed);
  lastSnapshot = snapshot;
  if (ready && moveCamera && automaticCamera) {
    const framing = cameraFramingAt(snapshot, {
      mode: tour,
      time: elapsed,
      aspect: camera.aspect,
      overviewDistance: radius(),
      worldDistance: radius() * zoomScale,
      skipContext: skipContinentalContext,
    });
    camera.fov = framing.fov;
    regionalFocus = framing.focus;
    cameraVerticalOffset = framing.verticalOffset;
    frameProjection();
    camera.position
      .fromArray(framing.direction)
      .multiplyScalar(framing.distance);
    camera.lookAt(center);
    viewport.dataset.framing = framing.kind;
  }
  if (ready)
    visualScale = Math.min(
      1,
      Math.max(
        0.001,
        ((camera.position.length() - 1.025) / (radius() - 1.025)) *
          (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) /
            Math.tan(THREE.MathUtils.degToRad(OVERVIEW_FOV / 2))),
      ),
    );
  cities = markerStateAt(elapsed, {
    mode: tour,
    pulse: state === "cinematic" && !motion.matches,
    settled: exploring && snapshot.index === stops.length - 1,
  });
  document.querySelector(".experience").dataset.presentation =
    tour === "intro" ? "story" : "detail";
  label(snapshot.index);

  if (tour === "intro") {
    const chapter = snapshot.chapter;
    if (lastChapter !== snapshot.chapterIndex) {
      const wasPresent = lastChapter >= 0;
      lastChapter = snapshot.chapterIndex;
      resizeOverlays();
      $("chapter-index").textContent =
        `CHAPTER ${snapshot.chapterIndex + 1} / ${chapters.length}`;
      $("chapter-period").textContent = chapter.period;
      $("chapter-title").textContent = chapter.title;
      $("chapter-copy").textContent = chapter.copy;
      $("chapter-quality").textContent = chapter.quality;
      captionAnimation?.cancel();
      if (
        wasPresent &&
        !motion.matches &&
        state === "cinematic" &&
        presentationPhase() === "story"
      ) {
        captionAnimation = $("story-caption").animate(
          [{ opacity: 0.2 }, { opacity: 1 }],
          { duration: 350, easing: "ease-out" },
        );
      }
    }
  }
  routes?.update(snapshot, {
    showBeacon: tour === "detail",
    quiet: presentationPhase() !== "explore",
    cities,
    visualScale,
    regionalFocus,
  });
  updateLayers(snapshot);
  syncUI();
  if (tour === "intro") {
    const description = `Chapter ${snapshot.chapterIndex + 1} of 8, ${snapshot.chapter.period}, ${snapshot.chapter.title}`;
    if (progress.getAttribute("aria-valuetext") !== description)
      progress.setAttribute("aria-valuetext", description);
  }
  return snapshot;
}
function render() {
  if (!ready || disposed || document.hidden || fallbackMode) return;
  sunlight.position
    .copy(camera.position)
    .multiplyScalar(2)
    .add(new THREE.Vector3(-2, 3, 1));
  renderer.render(scene, camera);
  cityLabels?.update(camera, cities, {
    phase: presentationPhase(),
    visible: layerVisibility.places,
  });
  routeDirections?.update(camera, lastSnapshot, {
    visible: layerVisibility.places,
    phase: presentationPhase(),
    toolsOpen: tools.open,
  });
}
function schedule() {
  if (!frame && ready && !document.hidden && state === "cinematic")
    frame = requestAnimationFrame(tick);
}
function stop(nextState = "interactive") {
  cancelAnimationFrame(frame);
  frame = 0;
  lastTime = 0;
  state = nextState;
}
function tick(time) {
  frame = 0;
  if (!ready || state !== "cinematic" || document.hidden) return;
  if (lastTime)
    elapsed = Math.min(elapsed + Math.min(time - lastTime, 100), duration());
  lastTime = time;
  zoomScale = cinematicScale(elapsed / duration());
  const snapshot = present();
  render();
  if (snapshot.complete) {
    if (tour === "intro") rememberIntro();
    const hadFocus =
      document.activeElement === play || document.activeElement === skip;
    exploring = true;
    stop();
    controls.update();
    syncUI();
    if (hadFocus) replay.focus({ preventScroll: true });
    render();
    $("status").textContent =
      "Journey complete. Explore the places, or continue to the work.";
  } else schedule();
}
function start(kind = tour) {
  automaticCamera = true;
  skipContinentalContext = false;
  exploring = false;
  tools.open = false;
  experience.dataset.toolsOpen = "false";
  tour = kind;
  lastUIKey = "";
  stop("cinematic");
  elapsed = 0;
  zoomScale = closeScale();
  $("status").textContent = "";
  present();
  controls.update();
  render();
  schedule();
}
function interrupt() {
  automaticCamera = !ready;
  if (ready) {
    frozenDistance = camera.position.length();
    viewport.dataset.framing = "manual";
  }
  exploring = true;
  if (tour === "intro") {
    elapsed = storyAt(elapsed).journeyTime;
    tour = "detail";
    rememberIntro();
    present(false);
  }
  captionAnimation?.cancel();
  interacted = true;
  stop();
  syncUI();
  $("status").textContent = "Explore freely · choose a stop to reorient.";
}
function choose(index) {
  automaticCamera = true;
  skipContinentalContext = true;
  exploring = true;
  if (tour === "intro") rememberIntro();
  tour = "detail";
  captionAnimation?.cancel();
  interacted = true;
  stop(fallbackMode ? "fallback" : "interactive");
  elapsed = arrivalTime(Math.max(0, Math.min(index, stops.length - 1)));
  zoomScale = 1;
  present();
  controls?.update();
  render();
  if (!fallbackMode) $("status").textContent = "";
}
function fallback(message) {
  exploring = true;
  $("status").dataset.important = "true";
  fallbackMode = true;
  stop("fallback");
  ready = false;
  $("fallback").hidden = false;
  viewport.hidden = true;
  $("status").textContent = message;
  $("hint").textContent = "Choose a stop, or read the journey below.";
  controls?.dispose();
  observer?.disconnect();
  renderer?.dispose();
  routes?.dispose();
  routes = null;
  cityLabels?.dispose();
  cityLabels = null;
  routeDirections?.dispose();
  routeDirections = null;
  countryBorder?.dispose();
  countryBorder = null;
  $("city-labels").hidden = true;
  archeryMarkers?.dispose();
  archeryMarkers = null;
  updateLayers(tour === "intro" ? storyAt(elapsed) : snapshotAt(elapsed));
  resources.forEach((r) => r.dispose());
  syncUI();
  document.documentElement.dataset.appReady = "true";
}
async function loadTexture(url = textureURL, timeout = 10000) {
  let timer;
  const loading = new THREE.TextureLoader().loadAsync(url).then((texture) => {
    if (disposed || fallbackMode) {
      texture.dispose();
      throw new Error("Texture arrived after cancellation");
    }
    return texture;
  });
  try {
    return await Promise.race([
      loading,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Texture timeout")), timeout);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function init() {
  try {
    // Retain the last frame for on-demand rendering: avoids blank still views
    // observed in Chrome after resize/view selection. Recheck memory on physical iPhones.
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    canvas.setAttribute(
      "aria-label",
      "Interactive Earth. Drag to rotate, or use arrow keys when focused. Use the Three pursuits link below to continue down the page.",
    );
    viewport.append(canvas);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      fallback(
        "The 3D view was interrupted. Reload to retry, or continue with the links above.",
      );
    });
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, 1, 0.005, 50);
    camera.position
      .fromArray(unit(locations[stops[0].location]))
      .multiplyScalar(4);
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.rotateSpeed = 0.55;
    controls.minPolarAngle = 0.13;
    controls.maxPolarAngle = Math.PI - 0.13;
    controls.addEventListener("start", interrupt);
    controls.addEventListener("change", render);
    canvas.addEventListener("keydown", (event) => {
      if (
        !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
      )
        return;
      event.preventDefault();
      interrupt();
      const spherical = new THREE.Spherical().setFromVector3(camera.position);
      spherical.theta +=
        event.key === "ArrowLeft"
          ? -0.12
          : event.key === "ArrowRight"
            ? 0.12
            : 0;
      spherical.phi = THREE.MathUtils.clamp(
        spherical.phi +
          (event.key === "ArrowUp"
            ? -0.12
            : event.key === "ArrowDown"
              ? 0.12
              : 0),
        0.13,
        Math.PI - 0.13,
      );
      camera.position.setFromSpherical(spherical);
      controls.update();
      syncUI();
      render();
    });
    const [baseTexture, flagTexture] = await Promise.all([
      loadTexture(),
      loadTexture(
        `${import.meta.env.BASE_URL}textures/country-flags.png?v=${__COUNTRY_OVERLAY_VERSION__}`,
        3000,
      ).catch(() => null),
    ]);
    let texture = baseTexture;
    if (flagTexture) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(baseTexture.image.width, flagTexture.image.width);
      canvas.height = Math.max(
        baseTexture.image.height,
        flagTexture.image.height,
      );
      const context = canvas.getContext("2d");
      context.drawImage(baseTexture.image, 0, 0, canvas.width, canvas.height);
      context.drawImage(flagTexture.image, 0, 0, canvas.width, canvas.height);
      texture = new THREE.CanvasTexture(canvas);
      baseTexture.dispose();
      flagTexture.dispose();
      baseTexture.image = null;
      flagTexture.image = null;
      viewport.dataset.countryColors = "ready";
    } else viewport.dataset.countryColors = "unavailable";
    resources.push(texture);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    const geometry = new THREE.SphereGeometry(1, 64, 40);
    const material = new THREE.MeshPhongMaterial({
      map: texture,
      shininess: 8,
      specular: 0x183348,
    });
    earth = new THREE.Mesh(geometry, material);
    scene.add(earth);
    resources.push(geometry, material);
    countryBorder = createCountryBorder(scene, geometry);
    viewport.dataset.countryBorder = "ready";
    const atmosphereMaterial = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
      vertexShader: `varying vec3 vNormal; varying vec3 vPosition;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vPosition=p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 vNormal; varying vec3 vPosition;
        void main(){float edge=pow(1.0-abs(dot(normalize(vNormal),normalize(-vPosition))),3.5);gl_FragColor=vec4(0.25,0.55,1.0,edge*0.34);}`,
    });
    atmosphere = new THREE.Mesh(geometry, atmosphereMaterial);
    atmosphere.scale.setScalar(1.035);
    scene.add(atmosphere);
    resources.push(atmosphereMaterial);
    scene.add(new THREE.AmbientLight(0x9ebaf0, 1.2));
    sunlight = new THREE.DirectionalLight(0xffffff, 2.2);
    scene.add(sunlight);
    // Modest, static points: no post-processing, particle simulation or extra render passes.
    const stars = new Float32Array(180 * 3);
    let seed = 17;
    const random = () =>
      ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < stars.length; i += 3) {
      const point = new THREE.Vector3().setFromSphericalCoords(
        15,
        Math.acos(2 * random() - 1),
        random() * Math.PI * 2,
      );
      stars.set(point.toArray(), i);
    }
    const starGeometry = new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.BufferAttribute(stars, 3),
    );
    const starMaterial = new THREE.PointsMaterial({
      color: 0x8eabc9,
      size: 0.017,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    scene.add(new THREE.Points(starGeometry, starMaterial));
    resources.push(starGeometry, starMaterial);
    routes = createRoutes(scene);
    archeryMarkers = createArcheryMarkers(scene);
    cityLabels = createCityLabels($("city-labels"));
    routeDirections = createRouteDirections($("city-labels"));
    ready = true;
    exploring = motion.matches || interacted || returning;
    state = "interactive";
    zoomScale = motion.matches || interacted || returning ? 1 : closeScale();
    present();
    const resize = () => {
      const { width, height } = viewport.getBoundingClientRect();
      camera.aspect = width / Math.max(height, 1);
      fitIdentityDock();
      frameProjection();
      if (!automaticCamera)
        camera.position.setLength(Math.max(1.06, frozenDistance));
      present(automaticCamera);
      renderer.setPixelRatio(pixelRatio(width, height));
      renderer.setSize(width, height, false);
      resizeOverlays();
      controls.update();
      render();
    };
    observer = new ResizeObserver(resize);
    observer.observe(viewport);
    resize();
    $("fallback").hidden = true;
    syncUI();
    $("hint").textContent = "Drag Earth to rotate · choose a stop to explore";
    if (motion.matches || interacted || returning) {
      $("status").textContent = motion.matches
        ? "Reduced motion: still view. Play only if you choose."
        : returning
          ? "Welcome back. Explore the places, or replay the introduction."
          : "";
    } else start("intro");
    // Settle the opening (or returning-visitor dock) before enabling its transition.
    // Initialization briefly passes through interactive mode before starting the intro.
    identityLine.getBoundingClientRect();
    document.documentElement.dataset.appReady = "true";
  } catch (error) {
    if (!disposed)
      fallback(
        "The interactive Earth is unavailable. Choose a stop or read the journey below.",
      );
  }
}
for (const layer of ["places", "archery"])
  on($(`${layer}-layer`), "click", () => {
    if (!ready) return;
    layerVisibility[layer] = !layerVisibility[layer];
    updateLayers(tour === "intro" ? storyAt(elapsed) : snapshotAt(elapsed));
    render();
  });
for (const trail of ["archery", "technology"])
  on($(`${trail}-trail-link`), "click", () => {
    const target = $(`${trail}-text`);
    target.open = true;
    if (tour === "intro") rememberIntro();
    if (state === "cinematic") {
      stop();
      syncUI();
    }
    // Focus the destination after native anchor navigation. This keeps the
    // fixed header clear and makes the opened trail discoverable by keyboard.
    target.focus({ preventScroll: true });
  });
on(play, "click", () => {
  if (!ready) return;
  if (state === "cinematic") {
    stop("paused");
    present(false);
    render();
  } else if (state === "paused" && elapsed < duration()) {
    exploring = false;
    tools.open = false;
    experience.dataset.toolsOpen = "false";
    state = "cinematic";
    syncUI();
    schedule();
  } else start();
});
on(replay, "click", () => {
  if (ready) {
    start("intro");
    play.focus({ preventScroll: true });
  }
});
on($("tour-mode"), "click", () => {
  if (ready) {
    rememberIntro();
    start("detail");
    play.focus({ preventScroll: true });
  }
});
on(tools, "toggle", () => {
  resizeOverlays();
  experience.dataset.toolsOpen = String(tools.open);
  if (tools.open && presentationPhase() === "explore" && tour === "intro") {
    elapsed = storyAt(elapsed).journeyTime;
    tour = "detail";
    present(false);
    render();
  } else {
    syncUI();
    render();
  }
});
on(skip, "click", () => {
  interrupt();
  if (ready) replay.focus({ preventScroll: true });
  render();
});
on($("previous"), "click", () => choose(selected - 1));
on($("next"), "click", () => choose(selected + 1));
on(stopSelect, "change", () => choose(Number(stopSelect.value)));
on(progress, "input", () => {
  automaticCamera = true;
  skipContinentalContext = true;
  exploring = true;
  interacted = true;
  stop(fallbackMode ? "fallback" : "paused");
  elapsed = Math.max(0, Math.min(Number(progress.value), 1)) * duration();
  zoomScale = motion.matches ? 1 : cinematicScale(elapsed / duration());
  present();
  controls?.update();
  render();
  if (!fallbackMode) $("status").textContent = "";
});
document
  .querySelectorAll(
    "header a, .continue, #pursuits a, .experience-connection a",
  )
  .forEach((link) =>
    on(link, "click", () => {
      if (tour === "intro") rememberIntro();
      if (state === "cinematic") {
        stop();
        syncUI();
        render();
      }
    }),
  );
document.querySelectorAll("a[data-experience]").forEach((link) =>
  on(link, "click", () => {
    const target = $(`experience-${link.dataset.experience}`);
    target.open = true;
    target.focus({ preventScroll: true });
    if (state === "cinematic") interrupt();
  }),
);
on(document, "visibilitychange", () => {
  cancelAnimationFrame(frame);
  frame = 0;
  lastTime = 0;
  if (!document.hidden) {
    render();
    schedule();
  }
});
on(identityLine, "transitionend", event => {
  if (event.propertyName !== "transform") return;
  resizeOverlays();
  render();
});
on(window, "resize", fitIdentityDock);
document.fonts.ready.then(() => {
  if (disposed) return;
  fitIdentityDock();
  resizeOverlays();
  render();
});
on(motion, "change", () => {
  if (motion.matches && ready) {
    captionAnimation?.cancel();
    exploring = true;
    stop();
    present(false);
    render();
    $("status").textContent =
      "Reduced motion enabled. Automatic camera motion stopped.";
  }
});
function dispose() {
  disposed = true;
  ready = false;
  stop();
  events.abort();
  observer?.disconnect();
  controls?.dispose();
  routes?.dispose();
  archeryMarkers?.dispose();
  cityLabels?.dispose();
  routeDirections?.dispose();
  countryBorder?.dispose();
  captionAnimation?.cancel();
  resources.forEach((r) => r.dispose());
  renderer?.dispose();
  renderer?.domElement.remove();
}
on(window, "pagehide", (event) => {
  if (!event.persisted) dispose();
});
if (import.meta.hot) import.meta.hot.dispose(dispose);
fitIdentityDock();
present(false);
init();
