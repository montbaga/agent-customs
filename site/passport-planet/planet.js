// The planet window, loaded by passport-planet.js when a visitor opens the map. It draws the Open
// Agentic Web Challenge as a planet of banknote lines: every team's site is on it, calls are flights, and
// the more sites call a site, the higher its mountain. A site without calls is a small island.
// No libraries. The flat map and the planet are one surface: uK bends it from 0 (flat) to 1 (round).
// Everything lives in a shadow tree, so the host page's styles and this window's never mix.
import { askAll, keyOf, LIST, readList, sameTeam } from "./live.js";
import { MAP } from "./map-data.js";
import { STYLE } from "./planet-style.js";

const DESK = "https://montbaga.github.io/agent-customs/";
const SVG = "http://www.w3.org/2000/svg";
const { sites, calls } = MAP;

const host = document.createElement("passport-planet-window");
const shadow = host.attachShadow({ mode: "open" });
const sheet = new CSSStyleSheet();
sheet.replaceSync(STYLE);
shadow.adoptedStyleSheets = [sheet];
const $ = (q) => shadow.querySelector(q);

// The fonts get names of their own, so they cannot change the host page. Without them the system's are used.
// A page that already has Geist is not asked to load it twice.
const has = (name) => [...document.fonts].some((f) => f.family.replace(/["']/g, "") === name);
const MONO = has("Geist Mono") ? "Geist Mono" : "Planet Mono";
for (const [name, file, same] of [["Planet Sans", "Geist-Variable.ttf", "Geist"], ["Planet Mono", "GeistMono-Variable.ttf", "Geist Mono"]]) {
  if (has(same)) continue;
  const font = new FontFace(name, `url("${new URL(`fonts/${file}`, import.meta.url)}")`, { weight: "100 900", display: "swap" });
  document.fonts.add(font);
  // Names measured in the system font are measured again.
  font.load().then(() => { for (const n of names) n.wide = 0; dirty = true; }, () => {});
}

const outside = { target: "_blank", rel: "noopener noreferrer" };
const icon = (...paths) => el("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, ...paths.map((d) => el("path", { d })));
const CROSS = "M7 7l10 10M17 7L7 17", PAUSE = "M9 7v10M15 7v10", PLAY = "M9 6.5l8 5.5-8 5.5z", ASIDE = "M7 7l5 5-5 5M13 7l5 5-5 5", ABOUT = "M12 11v6M12 7.2v.1";
const PLANET = ["M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M7 9.5h10M5.8 12.6h5M7.8 16h8.5", "M17.7 9.3c2.9-.2 4.7.4 4.8 1.5c.2 1.6-4.1 3.7-9.7 4.6S2.7 15.8 2.5 14.2c-.1-.9 1.1-1.9 3.2-2.9"];
const dialog = el("dialog", { class: "view", "data-view": "flat", "aria-labelledby": "title" },
  el("canvas", { id: "sky", tabindex: "0", role: "img", "aria-label": "A planet with every agent site on it. Use the arrow keys to turn it and plus or minus to zoom. The list of sites has the same information." }),
  el("div", { id: "labels", "aria-hidden": "true" }),
  el("header", { class: "head" },
    el("p", { class: "brand" }, icon(...PLANET), "Passport Planet"),
    el("h2", { id: "title" }, "The agentic web ", el("em", {}, "from orbit")),
    el("p", { class: "lead", id: "lead" }),
    el("label", { class: "pick" }, el("span", {}, "Fly to a site"), el("select", { id: "pick" }))),
  el("aside", { class: "card", id: "passport", "aria-live": "polite", "aria-label": "Passport of the chosen site", hidden: "" }),
  el("footer", { class: "foot" },
    el("div", { class: "views", role: "group", "aria-label": "View" },
      el("button", { type: "button", class: "small", "data-to": "planet", "aria-pressed": "true" }, "Planet"),
      el("button", { type: "button", class: "small", "data-to": "flat", "aria-pressed": "false" }, "Flat map")),
    el("button", { type: "button", class: "round", id: "pause" }),
    el("button", { type: "button", class: "round", popovertarget: "about", "aria-label": "About this map", title: "About this map" }, icon(ABOUT)),
    el("button", { type: "button", class: "go-live", id: "live" }, el("span", { class: "lamp", "aria-hidden": "true" }), el("span", { id: "live-word" }, "Go live")),
    el("p", { class: "status", id: "status", role: "status" })),
  el("div", { popover: "", id: "about", class: "about" }),
  el("button", { type: "button", class: "round shut", "aria-label": "Close the map", title: "Close the map", onclick: () => dialog.close() }, icon(CROSS)));
shadow.append(dialog);
document.body.append(host);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- What the map says -----------------------------------------------------------------------
let most = 1; // the highest number of sites that call one site
function weigh() {
  for (const s of sites) { s.in = []; s.out = []; }
  for (const [from, to] of calls) { sites[from].out.push(to); sites[to].in.push(from); }
  most = Math.max(1, ...sites.map((s) => s.in.length));
  for (const s of sites) {
    s.key ??= keyOf(s.site);
    s.short ??= shortName(s.name);
    s.ball ??= ball(s.lon, s.lat);
    s.fresh ??= new Set(); // callers found just now, that the saved copy does not have yet
    s.linked = s.in.length + s.out.length > 0;
    s.peak = s.in.length ? 0.018 + 0.297 * s.in.length / most : 0.006;
    s.width = s.in.length ? 0.06 + 0.08 * (s.in.length / most) ** 0.7 : 0.045;
    s.coast = s.linked ? 0.0135 : 0.0028; // how far its land reaches: a shared coast, or an island
  }
}

// "Name — what it does" becomes "Name". A part in Latin letters wins, as the fonts have no other script.
export function shortName(name) {
  const parts = name.split(/\s*[—–]\s*|\s·\s|:\s|\s\+\s/);
  return (parts.find((p) => /[a-z]{2}/i.test(p)) || name).trim();
}
// The machine-readable line of a passport: capitals, digits and < only.
export function mrz(text, length) {
  const s = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "<").replace(/^<|<$/g, "");
  return length ? s.slice(0, length).padEnd(length, "<") : s;
}

const ball = (lon, lat) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
weigh();
// How high a place is, and whether it is land (above 0.5). Every site stands on land, and connected neighbours share a coast.
// This runs for 65,000 places before the first picture, so it works with straight-line distances, not angles,
// and looks only at the sites around that latitude.
const REACH = 0.36, around = (lat) => sites.filter((s) => Math.abs(s.lat - lat) < REACH);
function groundAt(lon, lat, near_ = around(lat)) {
  const [x, y, z] = ball(lon, lat);
  let high = 0, near = 0;
  for (const { ball: b, peak, width, coast } of near_) {
    const d = 2 - 2 * (x * b[0] + y * b[1] + z * b[2]);
    if (d > 0.125) continue;
    near += Math.exp(-d / coast);
    high += peak * Math.exp(-d / (width * width));
  }
  const rough = Math.sin(9 * x + 4 * y) * Math.sin(8 * y - 5 * z) * 0.5 + Math.sin(21 * x - 13 * z) * Math.sin(19 * y + 11 * x) * 0.28 + Math.sin(43 * z + 31 * y) * Math.sin(47 * x) * 0.12;
  return [high, Math.min(near, 1.3) * (1 + 0.36 * rough) + 0.12 * rough];
}
const measure = () => { for (const s of sites) [s.h] = groundAt(s.lon, s.lat); };
measure();

// ---- The camera, kept the same in the shaders and here ----------------------------------------
const DIST = 4.2;
const cam = { k: 1, yaw: 0, pitch: 0, panX: 0, panY: 0, zoom: 1, w: 1, h: 1, cx: 0, cy: 0, radius: 300, flatScale: 0.4 };

const CAMERA = `
uniform float uK, uRadius, uScale; uniform vec4 uTurn; uniform vec2 uPan, uSize, uCenter;
vec3 outward(vec2 ll) { vec2 a = ll * max(uK, .02); return vec3(cos(a.y) * sin(a.x), sin(a.y), cos(a.y) * cos(a.x)); }
vec3 turn(vec3 p) { p = vec3(p.x * uTurn.y + p.z * uTurn.x, p.y, p.z * uTurn.y - p.x * uTurn.x); return vec3(p.x, p.y * uTurn.w - p.z * uTurn.z, p.y * uTurn.z + p.z * uTurn.w); }
vec3 place(vec2 ll, float h) { float k = max(uK, .02); vec3 n = outward(ll); return turn((vec3(n.xy, n.z - 1.) / k + vec3(0, 0, k) + n * h) * uScale + vec3(uPan, 0)); }
vec4 see(vec3 p) { float w = ${DIST.toFixed(1)} - p.z; return vec4((p.xy * uRadius * ${DIST.toFixed(1)} * 2. + uCenter * w) / uSize, 1.0834 * w - 1.0417, w); }
`;
function outward(lon, lat) {
  const k = Math.max(cam.k, 0.02);
  return [Math.cos(lat * k) * Math.sin(lon * k), Math.sin(lat * k), Math.cos(lat * k) * Math.cos(lon * k)];
}
function turn([x, y, z]) {
  const { ys, yc, ps, pc } = cam;
  const X = x * yc + z * ys, Z = z * yc - x * ys;
  return [X, y * pc - Z * ps, y * ps + Z * pc];
}
// Where a place is on the screen, in CSS pixels, and whether it faces us.
function locate(lon, lat, h) {
  const k = Math.max(cam.k, 0.02), n = outward(lon, lat), s = cam.scale;
  const p = turn([(n[0] / k + n[0] * h) * s + cam.px, (n[1] / k + n[1] * h) * s + cam.py, ((n[2] - 1) / k + k + n[2] * h) * s]);
  const v = turn(n), w = DIST - p[2], f = (cam.radius * cam.zoom * DIST) / w;
  const facing = (-p[0] * v[0] - p[1] * v[1] + w * v[2]) / Math.hypot(p[0], p[1], w);
  return { x: cam.w / 2 + cam.cx + p[0] * f, y: cam.h / 2 + cam.cy - p[1] * f, facing };
}
function settleCamera() {
  const { k } = cam;
  const yaw = cam.yaw * k, pitch = mix(-0.5, cam.pitch, k);
  cam.ys = Math.sin(yaw); cam.yc = Math.cos(yaw); cam.ps = Math.sin(pitch); cam.pc = Math.cos(pitch);
  cam.scale = mix(cam.flatScale, 1, k);
  cam.px = cam.panX * (1 - k); cam.py = cam.panY * (1 - k);
  cam.cx = mix(cam.mapX, cam.planetX, k); cam.cy = mix(cam.mapY, cam.planetY, k);
}

// ---- Shaders ------------------------------------------------------------------------------------
const INK = "vec3(.047,.114,.094)", PAPER = "vec3(.925,.894,.827)", LIME = "vec3(.784,.941,.235)", MOSS = "vec3(.239,.42,.039)", NIGHT = "vec3(.027,.071,.059)";
const SHADERS = {
  // Space behind the planet; paper behind the flat map.
  sky: [`in vec2 aAt; out vec2 vPx; uniform vec2 uSize, uCenter; void main() { vPx = aAt * uSize * .5 - uCenter * .5; gl_Position = vec4(aAt, 1, 1); }`,
    `in vec2 vPx; uniform float uK, uRadius, uTime; uniform vec4 uTurn; uniform vec2 uSize;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      float d = length(vPx) / uRadius;
      vec3 night = ${NIGHT} + vec3(.05, .12, .09) * exp(-max(d - 1.02, 0.) * 3.2);
      night += ${LIME} * .34 * exp(-max(d - 1.03, 0.) * 22.) * (.35 + .65 * smoothstep(-.9, .9, dot(normalize(vPx + .001), normalize(vec2(-.6, .7)))));
      for (int i = 0; i < 2; i++) {
        float cell = i == 0 ? 46. : 21.;
        vec2 p = (vPx + vec2(atan(uTurn.x, uTurn.y), -uTurn.z) * (i == 0 ? 90. : 45.)) / cell, c = floor(p);
        float r = hash(c + float(i) * 7.);
        vec2 at = vec2(hash(c + 3.1), hash(c + 9.7)) * .8 + .1;
        float size = (i == 0 ? 1.25 : .8) / cell;
        night += ${PAPER} * step(.7, r) * (1. - smoothstep(size * .5, size * 1.3, length(p - c - at))) * (.3 + .6 * fract(r * 91.)) * (.8 + .2 * sin(uTime * .9 + r * 60.));
      }
      vec3 paper = ${PAPER} * (1. - .1 * smoothstep(.3, 1.1, length(vPx / uSize) * 1.5));
      oColor = vec4(mix(paper, night, smoothstep(.15, .8, uK)), 1);
    }`],
  // Land and sea, drawn the way a banknote is: one set of lines, thick in the light and bent by the mountains.
  land: [`in vec2 aAt; in vec4 aForm; out vec2 vAt; out vec4 vForm; out vec3 vN, vP; ${CAMERA}
    void main() {
      vAt = aAt; vForm = aForm;
      vec2 a = aAt * max(uK, .02); float c = max(cos(aAt.y), .25);
      vec3 n = outward(aAt), e = vec3(cos(a.x), 0, -sin(a.x)), t = vec3(-sin(a.y) * sin(a.x), cos(a.y), -sin(a.y) * cos(a.x));
      vN = turn(normalize(n - 1.5 * (e * aForm.y / c + t * aForm.z)));
      vP = place(aAt, aForm.x); gl_Position = see(vP);
    }`,
    `in vec2 vAt; in vec4 vForm; in vec3 vN, vP; uniform float uK, uLines;
    float line(float v, float w) { float s = fwidth(v) * 1.1; float f = abs(fract(v) - .5); return mix(1. - smoothstep(w * .5 - s, w * .5 + s, f), w, smoothstep(.35, .7, s)); }
    void main() {
      float k = smoothstep(.15, .8, uK), h = vForm.x, land = vForm.w;
      vec3 n = normalize(vN), look = normalize(vec3(0, 0, ${DIST.toFixed(1)}) - vP);
      float light = clamp(dot(n, normalize(vec3(-.55, .6, .62))) * .85 + .12, 0., 1.), edge = 1. - max(dot(n, look), 0.);
      float on = smoothstep(.5 - fwidth(land), .5 + fwidth(land), land);
      float tone = mix(1. - light, light, k);
      float wave = .55 * sin(vAt.x * 34. + sin(vAt.y * 9.) * 2.) * (1. - on) + .15 * sin(vAt.x * 60.) * on;
      float v = vAt.y * uLines + wave - h * uLines * .28;
      float ink = mix(line(v * .5, .1) * .34, line(v, .1 + .74 * tone * tone + .1 * tone), on);
      float coast = 1. - smoothstep(.4, 1.7, abs(land - .5) / max(fwidth(land), 1e-5));
      float shore = line(land * 13., .16) * smoothstep(.1, .46, land) * (1. - on) * .6;
      float rise = smoothstep(.05, .26, h);
      vec3 base = mix(${PAPER} * (.985 - .05 * (1. - on)), mix(${NIGHT} * 1.05, ${INK} * 1.25, on) * (.55 + .7 * light), k);
      vec3 print = mix(mix(${INK}, ${MOSS}, rise), mix(${PAPER} * (.2 + .8 * light), ${LIME} * (.45 + .65 * light), rise), k);
      vec3 color = mix(base, print, clamp(max(ink, max(coast * .95, shore)), 0., 1.) * mix(.72, .82, k));
      color += k * mix(vec3(.2, .42, .3), ${LIME}, .35) * pow(edge, 3.2) * (.12 + .6 * light);
      float fade = mix(smoothstep(3.14, 2.9, abs(vAt.x)) * smoothstep(1.57, 1.36, abs(vAt.y)), 1., k);
      oColor = vec4(mix(${PAPER}, color, fade), 1);
    }`],
  // Routes: ribbons of even width on the screen, with a light running from the caller to the site it calls.
  route: [`in vec2 aStep; in vec4 aLeg; in vec4 aInfo; out float vS, vSide, vOn, vSeed; ${CAMERA}
    uniform float uChosen;
    vec3 ball(vec2 l) { return vec3(cos(l.y) * sin(l.x), sin(l.y), cos(l.y) * cos(l.x)); }
    vec3 path(float s) {
      vec3 a = ball(aLeg.xy), b = ball(aLeg.zw); float t = acos(clamp(dot(a, b), -1., 1.));
      vec3 g = (a * sin((1. - s) * t) + b * sin(s * t)) / max(sin(t), 1e-4);
      vec2 flat_ = mix(aLeg.xy, aLeg.zw, s), round_ = vec2(atan(g.x, g.z), asin(clamp(g.y, -1., 1.)));
      round_.x += 6.28318531 * floor((flat_.x - round_.x) / 6.28318531 + .5);
      return place(mix(flat_, round_, uK), mix(aInfo.x, aInfo.y, s) + .012 + (.05 + .22 * min(t, 1.1)) * 4. * s * (1. - s) * .8);
    }
    void main() {
      float from = floor(aInfo.z / 4096.), to = mod(aInfo.z, 4096.);
      vOn = abs(from - uChosen) < .5 || abs(to - uChosen) < .5 ? 1. : 0.;
      vS = aStep.x; vSide = aStep.y; vSeed = aInfo.w;
      vec4 p = see(path(aStep.x)), q = see(path(aStep.x + .01));
      vec2 d = (q.xy / q.w - p.xy / p.w) * uSize; d = normalize(d + 1e-5);
      p.xy += vec2(-d.y, d.x) * aStep.y * mix(1.1, 1.9, vOn) * 2. / uSize * p.w;
      gl_Position = p;
    }`,
    `in float vS, vSide, vOn, vSeed; uniform float uK, uTime, uChosen;
    void main() {
      float k = smoothstep(.15, .8, uK), behind = fract(uTime * .16 + vSeed) * 1.5 - vS;
      float pulse = behind > 0. ? exp(-behind * 11.) : 0.;
      float quiet = uChosen < 0. ? .3 : .09;
      vec3 color = mix(mix(${INK}, ${MOSS}, vOn), mix(${PAPER}, ${LIME}, vOn), k);
      float a = mix(quiet, .8, vOn) + pulse * mix(uChosen < 0. ? .6 : .3, 1., vOn);
      a *= 1. - smoothstep(.45, 1., abs(vSide));
      oColor = vec4(mix(color, mix(color, vec3(1), .5), pulse * k), 1) * clamp(a, 0., 1.);
    }`],
  // Cities, and the ring that spreads when a flight lands.
  city: [`in vec4 aCity; in vec3 aMark; out float vKind, vOn, vAge, vSize, vState; ${CAMERA}
    uniform float uChosen, uOver, uTime, uPixel;
    void main() {
      vKind = aMark.x; vOn = abs(aCity.w - uChosen) < .5 ? 1. : abs(aCity.w - uOver) < .5 ? .6 : 0.;
      float flight = fract(uTime * .16 + aMark.y) * 1.5;
      vAge = vKind > .5 ? clamp((flight - 1.) / .5, 0., 1.) : 0.;
      float size = vKind > .5 ? (flight < 1. ? 0. : 10. + 30. * vAge) : (9. + 9. * aMark.y) * clamp(uRadius / 250., .7, 1.) + 7. * vOn;
      if (vKind > 1.5) { vAge = (uTime - aMark.y) / 1.5; size = vAge > 0. && vAge < 1. ? 14. + 54. * vAge : 0.; vAge = clamp(vAge, 0., 1.); }
      vState = aMark.z;
      vSize = size * uPixel;
      vec3 p = place(aCity.xy, aCity.z + .012); gl_Position = see(p); gl_Position.z -= .012;
      gl_PointSize = vSize;
    }`,
    `in float vKind, vOn, vAge, vSize, vState; uniform float uK;
    void main() {
      float k = smoothstep(.15, .8, uK), r = length(gl_PointCoord - .5) * 2., s = 2.4 / max(vSize, 1.);
      vec3 mark = mix(mix(${INK}, ${MOSS}, step(.5, vOn)), mix(${PAPER}, ${LIME}, step(.5, vOn)), k), ground = mix(${PAPER}, ${NIGHT}, k);
      vec3 lit = mix(${MOSS}, ${LIME}, k);
      if (vKind > 1.5) mark = lit;
      if (vKind > .5) { float a = (1. - smoothstep(s, s * 2., abs(r - .9 + s))) * (1. - vAge) * .8; oColor = vec4(mark, 1) * a; return; }
      float all = 1. - smoothstep(1. - s, 1., r), ring = smoothstep(.7 - s, .7, r), dot_ = 1. - smoothstep(.42 - s, .42, r);
      oColor = vec4(mix(mix(ground, mark, ring), vState > .5 ? lit : mark, dot_), 1) * all * (vState < -.5 ? .32 : 1.);
    }`],
  // The belt: the passport's machine-readable line, in orbit.
  belt: [`in vec2 aAt; out vec2 vAt; out float vFront; uniform float uSpin, uWide; ${CAMERA}
    void main() {
      float a = aAt.x * 6.28318531 + uSpin, c = cos(.3), s = sin(.3), cz = cos(.2), sz = sin(.2);
      vec3 p = vec3(sin(a) * uWide, aAt.y * .062, cos(a) * uWide);
      p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
      vFront = cos(a); vAt = vec2(aAt.x, .5 - aAt.y * .5); gl_Position = see(p * mix(1.5, 1., uK));
    }`,
    `in vec2 vAt; in float vFront; uniform sampler2D uText; uniform float uK;
    void main() {
      float t = texture(uText, vAt).r, rim = smoothstep(.44, .47, abs(vAt.y - .5)), front = smoothstep(-.25, .35, vFront);
      float a = smoothstep(.8, 1., uK) * mix(.16, .92, front);
      oColor = vec4(mix(${LIME}, ${PAPER}, 1. - front), 1) * a * max(t, rim * .55) + vec4(${NIGHT}, 1) * a * .3 * (1. - max(t, rim));
    }`],
};

// ---- Drawing ---------------------------------------------------------------------------------------
const canvas = $("#sky");
const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "high-performance" });
const parts = {};

// The graphics card gets all its programs at once and works on them in the background.
const programs = {};
function compile() {
  for (const [name, [vertex, fragment]] of Object.entries(SHADERS)) {
    const p = gl.createProgram(), pair = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, `out vec4 oColor;\n${fragment}`]].map(([type, code]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${code}`);
      gl.compileShader(s);
      gl.attachShader(p, s);
      return s;
    });
    gl.linkProgram(p);
    programs[name] = { p, pair };
  }
}
const nextFrame = () => new Promise((done) => requestAnimationFrame(done));
async function prepare() {
  compile();
  await nextFrame(); await nextFrame();
  const background = gl.getExtension("KHR_parallel_shader_compile");
  if (background) while (!Object.values(programs).every(({ p }) => gl.getProgramParameter(p, background.COMPLETION_STATUS_KHR))) await nextFrame();
  for (const made of Object.values(programs)) {
    const { p, pair } = made;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || pair.map((s) => gl.getShaderInfoLog(s)).join("\n"));
    made.at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      made.at[name] = gl.getUniformLocation(p, name);
    }
  }
  build();
  printBelt();
}
function part(name, data, layout, mode, index) {
  const made = programs[name], buffers = [gl.createBuffer(), gl.createBuffer()];
  if (parts[name]) { gl.deleteVertexArray(parts[name].vao); parts[name].buffers.forEach((b) => gl.deleteBuffer(b)); }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const stride = layout.reduce((n, [, size]) => n + size, 0);
  let offset = 0;
  for (const [attribute, size] of layout) {
    const slot = gl.getAttribLocation(made.p, attribute);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, offset * 4);
    offset += size;
  }
  if (index) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  parts[name] = { p: made.p, at: made.at, vao, buffers, mode, count: index ? index.length : data.length / stride, indexed: Boolean(index) };
}

function build() {
  part("sky", new Float32Array([-1, -1, 3, -1, -1, 3]), [["aAt", 2]], gl.TRIANGLES);

  const W = 360, H = 180;
  const land = new Float32Array((W + 1) * (H + 1) * 6);
  const at = (x, y) => (y * (W + 1) + x) * 6;
  let row;
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
    const lon = (x / W - 0.5) * 2 * Math.PI, lat = (y / H - 0.5) * Math.PI, o = at(x, y);
    if (!x) row = around(lat);
    land[o] = lon; land[o + 1] = lat; [land[o + 2], land[o + 5]] = groundAt(lon, lat, row);
  }
  const step = Math.PI / H;
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
    const o = at(x, y), y0 = Math.max(y - 1, 0), y1 = Math.min(y + 1, H);
    land[o + 3] = (land[at((x + 1) % W, y) + 2] - land[at((x + W - 1) % W, y) + 2]) / (2 * step);
    land[o + 4] = (land[at(x, y1) + 2] - land[at(x, y0) + 2]) / ((y1 - y0) * step);
  }
  const faces = new Uint32Array(W * H * 6);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = y * (W + 1) + x, b = a + 1, c = a + W + 1, d = c + 1;
    faces.set([a, b, c, b, d, c], i); i += 6;
  }
  part("land", land, [["aAt", 2], ["aForm", 4]], gl.TRIANGLES, faces);

  const STEPS = 40, route = [];
  calls.forEach(([a, b], n) => {
    const A = sites[a], B = sites[b], seed = (n * 0.618034) % 1;
    const info = [A.lon, A.lat, B.lon, B.lat, A.h, B.h, a * 4096 + b, seed];
    for (let i = 0; i < STEPS; i++) {
      const s = i / STEPS, e = (i + 1) / STEPS;
      for (const [t, side] of [[s, -1], [s, 1], [e, -1], [e, -1], [s, 1], [e, 1]]) route.push(t, side, ...info);
    }
  });
  part("route", new Float32Array(route), [["aStep", 2], ["aLeg", 4], ["aInfo", 4]], gl.TRIANGLES);

  lights();
  const belt = [];
  for (let i = 0; i <= 200; i++) belt.push(i / 200, -1, i / 200, 1);
  part("belt", new Float32Array(belt), [["aAt", 2]], gl.TRIANGLE_STRIP);
}

// Three kinds of mark: a landing flight's ring (1), the ring of a site that just answered (2), and the city itself (0),
// with a lit centre when the site answered and a faint one when it did not.
function lights() {
  const marks = [];
  // A few landing rings for each site are enough: a busy one would flicker.
  for (const [b, s] of sites.entries()) for (let n = 0; n < Math.min(s.in.length, 3); n++) marks.push(s.lon, s.lat, s.h, b, 1, ((b + 7 * n) * 0.618034) % 1, 0);
  sites.forEach((s, i) => {
    if (s.seen !== undefined) marks.push(s.lon, s.lat, s.h, i, 2, s.seen, 0);
    marks.push(s.lon, s.lat, s.h, i, 0, s.in.length ? s.in.length / most : s.linked ? -0.2 : -0.5, s.state ?? 0);
  });
  part("city", new Float32Array(marks), [["aCity", 4], ["aMark", 3]], gl.POINTS);
  dirty = true;
}

// The text on the belt is the map itself: each called site and how many teams call it.
let beltText = null;
async function printBelt() {
  await document.fonts.load(`600 40px "${MONO}"`).catch(() => {});
  const c = document.createElement("canvas");
  c.width = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE)); c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.textBaseline = "middle"; ctx.font = `600 44px "${MONO}", monospace`;
  const room = Math.floor(c.width / ctx.measureText("<").width);
  const ranked = [...sites].sort((a, b) => b.in.length - a.in.length);
  let text = "P<AGENTIC<WEB<<";
  for (const s of ranked) {
    if (!s.in.length) break;
    const next = `${mrz(s.short)}<${s.in.length}<<<`;
    if (text.length + next.length > room) break;
    text += next;
  }
  text = text.padEnd(room, "<");
  ctx.setTransform(c.width / ctx.measureText(text).width, 0, 0, 1, 0, 0);
  ctx.fillText(text, 0, 34);
  if (beltText) gl.deleteTexture(beltText);
  gl.bindTexture(gl.TEXTURE_2D, beltText = gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  dirty = true;
}

function draw(name, extra = {}) {
  const { p, at, vao, mode, count, indexed } = parts[name];
  gl.useProgram(p);
  const values = {
    uK: cam.k, uRadius: cam.radius * cam.zoom, uScale: cam.scale, uTurn: [cam.ys, cam.yc, cam.ps, cam.pc], uPan: [cam.px, cam.py],
    uSize: [cam.w, cam.h], uCenter: [cam.cx * 2, -cam.cy * 2], uTime: clock, uPixel: pixel(), uChosen: chosen, uOver: over, ...extra,
  };
  for (const [key, slot] of Object.entries(at)) {
    const v = values[key];
    if (Array.isArray(v)) gl[`uniform${v.length}fv`](slot, v);
    else if (v !== undefined) gl.uniform1f(slot, v);
  }
  gl.bindVertexArray(vao);
  if (indexed) gl.drawElements(mode, count, gl.UNSIGNED_INT, 0);
  else gl.drawArrays(mode, 0, count);
}
const pixel = () => canvas.width / cam.w;

// ---- The view -----------------------------------------------------------------------------------------
let answered = false, live = false, own = -1, running = false, fresh = true, coming = 0, ready = null, chosen = -1, over = -1, clock = 3, paused = still.matches, dirty = true, last = 0, bend = null, fly = null, target = 1, sway = 0;
const passport = $("#passport");

function resize() {
  const box = canvas.getBoundingClientRect(), scale = Math.min(devicePixelRatio || 1, 2);
  cam.w = box.width; cam.h = box.height;
  canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
  const phone = box.width <= 860, open = !passport.hidden;
  const right = phone || !open ? 0 : 424, top = phone ? (open ? 112 : 204) : 0, bottom = phone ? (open ? box.height * 0.5 : 130) : 0;
  // The planet sits beside the heading, the flat map under it.
  const left = phone ? 0 : Math.min(0.25 * box.width, 420), roomW = box.width - left - right, roomH = box.height - top - bottom;
  const under = phone ? top : Math.min(350, box.height * 0.4), above = phone ? bottom : 84;
  cam.goX = (left - right) / 2; cam.goY = (top - bottom) / 2;
  cam.goMapX = -right / 2; cam.goMapY = (under - above) / 2;
  cam.goRadius = Math.max(70, Math.min(roomW / 2.6, roomH / 2.6));
  cam.goFlat = Math.min((box.width - right) * 0.86 / 6.28, (box.height - under - above) / 2.7) / cam.goRadius;
  if (fresh) Object.assign(cam, { planetX: cam.goX, planetY: cam.goY, mapX: cam.goMapX, mapY: cam.goMapY, radius: cam.goRadius, flatScale: cam.goFlat });
  dirty = true;
}

function frame(now) {
  coming = requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!paused) { clock += dt; if (!held && !fly) sway += dt; }
  const ease1 = still.matches ? 1 : 1 - Math.exp(-dt * 7);
  for (const [a, b] of [["planetX", "goX"], ["planetY", "goY"], ["mapX", "goMapX"], ["mapY", "goMapY"], ["radius", "goRadius"], ["flatScale", "goFlat"]]) {
    if (Math.abs(cam[a] - cam[b]) > 0.0005) { cam[a] = mix(cam[a], cam[b], ease1); dirty = true; }
  }
  if (bend) {
    const t = clamp((now - bend.start) / bend.time, 0, 1);
    cam.k = mix(bend.from, target, ease(t)); dirty = true;
    if (t === 1) bend = null;
  }
  if (fly) {
    const t = clamp((now - fly.start) / fly.time, 0, 1), e = ease(t);
    for (const key of ["yaw", "pitch", "panX", "panY", "zoom"]) cam[key] = mix(fly.from[key], fly.to[key], e);
    dirty = true;
    if (t === 1) fly = null;
  }
  if (answered && parts.city) { answered = false; lights(); }
  if (paused && !dirty) return;
  dirty = false;
  const rest = cam.yaw;
  cam.yaw += 0.1 * Math.sin(sway * 0.3);
  settleCamera();
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  draw("sky");
  gl.enable(gl.DEPTH_TEST);
  draw("land", { uLines: Math.round(cam.goRadius / 4.6) });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  if (cam.k > 0.8) draw("belt", { uSpin: -clock * 0.035 - 0.2, uWide: 1.42 });
  draw("route");
  draw("city");
  gl.depthMask(true);
  label();
  cam.yaw = rest;
}

const names = [];
function nameAll() {
  for (let i = names.length; i < sites.length; i++) {
    const el = document.createElement("span");
    el.textContent = sites[i].short;
    $("#labels").append(el);
    names.push({ el, i, wide: 0 });
  }
}
nameAll();
// The chosen site first, then the one under the pointer, its partners, and the most called. No name covers another.
function label() {
  const near = new Set(chosen < 0 ? [] : [...sites[chosen].in, ...sites[chosen].out]);
  const rank = (i) => (i === chosen ? 1000 : i === over ? 900 : (near.has(i) ? 100 : 0) + sites[i].in.length);
  const taken = [], room = (cam.w <= 860 ? 7 : 13) * Math.max(1, cam.zoom) ** 2;
  // All widths are read before anything is moved, so the browser lays the page out once.
  for (const n of names) n.wide ||= n.el.offsetWidth;
  const bound = passport.hidden || cam.w <= 860 ? cam.w : cam.w - 424;
  for (const n of [...names].sort((a, b) => rank(b.i) - rank(a.i))) {
    const s = sites[n.i], r = rank(n.i);
    let show = taken.length < room && (r >= 4 || cam.zoom > 1.7);
    if (show) {
      const at = s.at = locate(s.lon, s.lat, s.h + 0.012);
      const wide = n.wide * (n.i === chosen ? 1.25 : 1), x = at.x - wide / 2, y = at.y + 11;
      show = at.facing > 0.16 && x > 4 && x + wide < bound
        && (n.i === chosen || !taken.some((t) => x < t[2] + 5 && x + wide > t[0] - 5 && y < t[3] && y + 17 > t[1]));
      if (show) {
        taken.push([x, y, x + wide, y + 17]);
        n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    }
    n.el.classList.toggle("on", show);
    n.el.classList.toggle("chosen", n.i === chosen);
  }
}

function pick(x, y) {
  let best = -1, near = 24;
  sites.forEach((s, i) => {
    const at = locate(s.lon, s.lat, s.h + 0.012), d = Math.hypot(at.x - x, at.y - y);
    if (at.facing > 0.08 && d < near) { near = d; best = i; }
  });
  return best;
}

// A chosen site stops above the middle, so its mountain stands up against the sky.
const lean = (s) => clamp(s.lat - 0.5, -1.2, 1.2);
function flyTo(i) {
  const s = sites[i], from = { yaw: cam.yaw, pitch: cam.pitch, panX: cam.panX, panY: cam.panY, zoom: cam.zoom };
  const turnBy = (((-s.lon - cam.yaw) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  const zoom = Math.max(cam.zoom, 1);
  const to = { yaw: cam.yaw + turnBy, pitch: lean(s), panX: zoom > 1.2 ? -s.lon * cam.goFlat : 0, panY: zoom > 1.2 ? -s.lat * cam.goFlat : 0, zoom };
  if (still.matches) { Object.assign(cam, to); dirty = true; return; }
  fly = { from, to, start: performance.now(), time: 700 + 500 * Math.min(Math.abs(turnBy), 2) };
}

function choose(i, { move = true } = {}) {
  chosen = i;
  $("#pick").value = i < 0 ? "" : String(i);
  passport.hidden = i < 0;
  dialog.classList.toggle("has-passport", i >= 0);
  if (i >= 0) { openPassport(sites[i], i); if (move) flyTo(i); }
  for (const n of names) n.wide = 0;
  resize();
}

function view(to, time = 2400) {
  target = to === "planet" ? 1 : 0;
  for (const b of shadow.querySelectorAll("[data-to]")) b.setAttribute("aria-pressed", String(b.dataset.to === to));
  setTimeout(() => { dialog.dataset.view = target ? "planet" : "flat"; }, still.matches ? 0 : time * 0.36);
  cam.panX = cam.panY = 0;
  if (still.matches) { cam.k = target; dirty = true; return; }
  bend = { from: cam.k, start: performance.now(), time };
}

// ---- The passport ------------------------------------------------------------------------------------------
function el(tag, props = {}, ...children) {
  const svg = ["svg", "path", "circle", "text", "linearGradient", "stop"].includes(tag);
  const node = svg ? document.createElementNS(SVG, tag) : document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "onclick") node.addEventListener("click", value);
    else if (key.startsWith("--")) node.style.setProperty(key, value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}
// The picture in a passport is the site's own mountain, engraved like the planet, with its flights.
// It is as high as on the planet, and the small hills around it come from its address.
function portrait(s) {
  const size = s.in.length / most, middle = 194, ground = 112, high = s.in.length ? 14 + 62 * size ** 0.85 : 4, wide = 30 + 26 * size, top = ground - high;
  const hills = [0, 1, 2].map((n) => { const d = [...s.key].reduce((sum, c) => (sum * (31 + n) + c.charCodeAt(0)) % 997, n); return { x: [60, 318, 262][n] + (d % 50) - 25, row: 3 + (d % 14), high: 4 + (d % 9), wide: 20 + (d % 23) }; });
  const box = el("svg", { viewBox: "0 0 388 150", class: "portrait", "aria-hidden": "true" });
  for (let row = 0; row < 24; row++) {
    const base = 62 + row * 4.5, hill = (x, h) => h.high * Math.exp(-(((x - h.x) / h.wide) ** 2) - (((row - h.row) / 3.2) ** 2));
    let d = "M-9 190";
    for (let x = -9; x <= 398; x += 3) {
      const lift = hills.reduce((sum, h) => sum + hill(x, h), hill(x, { x: middle, row: 11, high, wide }));
      d += `L${x} ${(base - lift + 0.8 * Math.sin(x / 6 + row * 0.7)).toFixed(1)}`;
    }
    // Each line turns to lime as it climbs above its own ground, as on the planet.
    box.append(el("linearGradient", { id: `row${row}`, gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: base - 52, y2: base - 10 }, el("stop", { offset: 0, class: "peak" }), el("stop", { offset: 1, class: "plain" })),
      el("path", { d: `${d}L398 190Z`, class: "relief", stroke: `url(#row${row})` }));
  }
  const partners = s.in.length + s.out.length, dots = [];
  for (let n = 0; n < partners; n++) {
    const a = ((n + 0.5) / partners) * 2 * Math.PI, x = middle + 158 * Math.cos(a), y = ground + 2 + 26 * Math.sin(a);
    box.append(el("path", { d: `M${x.toFixed(1)} ${y.toFixed(1)}Q${((x + middle) / 2).toFixed(1)} ${(top - 26).toFixed(1)} ${middle} ${top.toFixed(1)}`, class: "flight" }));
    dots.push(el("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.8, class: "town" }));
  }
  box.append(...dots, el("circle", { cx: middle, cy: top, r: 7, class: "here" }), el("circle", { cx: middle, cy: top, r: 2.6, class: "here-dot" }));
  return box;
}
// Two or three short lines of capitals, cut to what a stamp can hold.
function stampLines(name) {
  const lines = [];
  for (const word of name.toUpperCase().split(/\s+/)) {
    const w = word.length > 11 ? `${word.slice(0, 10)}.` : word;
    if (lines.length && (lines.at(-1) + w).length < 10) lines[lines.length - 1] += ` ${w}`;
    else lines.push(w);
  }
  return lines.slice(0, 3);
}
function visa(i, n, fresh) {
  const s = sites[i], lines = stampLines(s.short);
  const stamp = el("svg", { viewBox: "0 0 84 84", "aria-hidden": "true" }, el("circle", { cx: 42, cy: 42, r: 39 }), el("circle", { cx: 42, cy: 42, r: 35, "stroke-dasharray": "1.5 3", "stroke-width": "1.2" }));
  lines.forEach((line, row) => stamp.append(el("text", { x: 42, y: 45.5 + (row - (lines.length - 1) / 2) * 11.5, ...(line.length > 9 ? { textLength: 60, lengthAdjust: "spacingAndGlyphs" } : {}) }, line)));
  return el("li", {}, el("button", { type: "button", class: fresh ? "fresh" : "", title: fresh ? `${s.name}: found just now` : s.name, "aria-label": `Fly to ${s.short}${fresh ? ", new" : ""}`, "--lean": `${((i * 37) % 25) - 12}deg`, "--n": n, onclick: () => choose(i) }, stamp));
}
const words = (t) => t.replace("_", " ").replace(/^./, (c) => c.toUpperCase());

function openPassport(s) {
  const name = mrz(s.short);
  const inspect = `${DESK}?inspect=${encodeURIComponent(s.site)}`;
  passport.replaceChildren(
    portrait(s),
    el("button", { type: "button", class: "card-close", "aria-label": "Hide the passport", title: "Hide the passport", onclick: () => { choose(-1); canvas.focus({ preventScroll: true }); } },
      icon(ASIDE)),
    el("p", { class: "passport-kind" }, `${s === sites[own] ? "This site" : "Passport"}${s.id ? ` · ${s.id}` : ""}`),
    el("h2", {}, s.name),
    ...(s.about ? [el("p", { class: "passport-about" }, s.about)] : []),
    el("dl", { class: "passport-facts" },
      el("div", {}, el("dt", {}, "Called by"), el("dd", {}, `${s.in.length} ${s.in.length === 1 ? "site" : "sites"}`)),
      el("div", {}, el("dt", {}, "Calls"), el("dd", {}, `${s.out.length} ${s.out.length === 1 ? "site" : "sites"}`)),
      ...(s.tags?.length ? [el("div", {}, el("dt", {}, "Works in"), el("dd", {}, words(s.tags[0])))] : [])),
    el("h3", {}, "Visas from sites that call it"),
    s.in.length ? el("ul", { class: "visas" }, ...[...s.in].sort((a, b) => s.fresh.has(b) - s.fresh.has(a)).map((i, n) => visa(i, n, s.fresh.has(i)))) : el("p", { class: "passport-none" }, "No visas yet. No other team's site calls this one."),
    ...(s.out.length ? [el("h3", {}, "Flies to"), el("ul", { class: "calls" }, ...s.out.map((i) => el("li", {}, el("button", { type: "button", onclick: () => choose(i) }, sites[i].short))))] : []),
    el("div", { class: "passport-go" }, el("a", { class: "button primary", href: inspect, ...outside }, "Inspect this site"), el("a", { class: "button ghost", href: s.site, ...outside }, "Open site")),
    el("p", { class: "passport-fine" }, "Visas show who calls whom. They are not a safety verdict; the inspection is."),
    el("p", { class: "passport-mrz", "aria-hidden": "true" }, `P<WWW${name}`.padEnd(44, "<").slice(0, 44), "\n", `${(s.id ?? "").padEnd(7, "<")}<${String(s.in.length).padStart(2, "0")}IN${String(s.out.length).padStart(2, "0")}OUT<${MAP.updated.replaceAll("-", "")}`.padEnd(44, "<")),
  );
  passport.scrollTop = 0;
  passport.classList.remove("turn");
  void passport.offsetWidth;
  passport.classList.add("turn");
}

// ---- Hands on the planet --------------------------------------------------------------------------------------
let held = null;
const fingers = new Map();
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
  held = { x: e.clientX, y: e.clientY, moved: 0 };
  fly = null;
});
canvas.addEventListener("pointermove", (e) => {
  if (!held) {
    if (e.pointerType === "touch") return;
    const now = pick(e.clientX, e.clientY);
    if (now !== over) { over = now; dirty = true; canvas.classList.toggle("over-site", over >= 0); }
    return;
  }
  if (!fingers.has(e.pointerId)) return;
  const before = spread();
  fingers.set(e.pointerId, e);
  if (fingers.size > 1) { zoomBy(spread() / before); held.moved = 99; return; }
  drag(e.clientX - held.x, e.clientY - held.y);
  held = { x: e.clientX, y: e.clientY, moved: held.moved + Math.hypot(e.clientX - held.x, e.clientY - held.y) };
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (e) => {
  fingers.delete(e.pointerId);
  if (type === "pointerup" && held && held.moved < 6) {
    const hit = pick(e.clientX, e.clientY);
    if (hit >= 0) choose(hit);
  }
  const rest = [...fingers.values()][0];
  held = rest ? { x: rest.clientX, y: rest.clientY, moved: 99 } : null;
});
canvas.addEventListener("pointerleave", () => { if (over >= 0 && !held) { over = -1; dirty = true; } });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); fly = null; zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
canvas.addEventListener("keydown", (e) => {
  const move = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
  if (move) drag(...move);
  else if (e.key === "+" || e.key === "=") zoomBy(1.2);
  else if (e.key === "-") zoomBy(1 / 1.2);
  else return;
  e.preventDefault();
});
function spread() {
  const [a, b] = [...fingers.values()];
  return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 1;
}
function drag(dx, dy) {
  const size = cam.radius * cam.zoom;
  if (target) { cam.yaw += dx / size; cam.pitch = clamp(cam.pitch + dy / size, -1.35, 1.35); }
  else { cam.panX = clamp(cam.panX + dx / size, -3, 3); cam.panY = clamp(cam.panY - dy / size, -1.5, 1.5); }
  dirty = true;
}
function zoomBy(f) { cam.zoom = clamp(cam.zoom * f, 0.7, 4); dirty = true; }

// ---- Start --------------------------------------------------------------------------------------------------------
// Each row reads like the belt: the name, a run of <, and how many teams call it. Browsers that cannot
// style a list (appearance: base-select) show their own list with the same words.
const option = (s) => el("option", { value: String(sites.indexOf(s)) }, el("span", { class: "name" }, s.short), " ", el("span", { class: "run" }), el("span", { class: "count" }, String(s.in.length)));
function list() {
  const connected = sites.filter((s) => s.linked).length, byCalls = [...sites].sort((a, b) => b.in.length - a.in.length || a.short.localeCompare(b.short));
  $("#pick").replaceChildren(el("button", {}, el("selectedcontent")), el("option", { value: "" }, el("span", { class: "name" }, "Pick a site"), el("span", { class: "run" })),
    el("optgroup", { label: "Called by other teams" }, ...byCalls.filter((s) => s.in.length).map(option)),
    el("optgroup", { label: "Calling others" }, ...byCalls.filter((s) => s.linked && !s.in.length).map(option)),
    el("optgroup", { label: "No calls yet" }, ...byCalls.filter((s) => !s.linked).map(option)));
  $("#pick").value = chosen < 0 ? "" : String(chosen);
  $("#lead").textContent = `${sites.length} agent sites. ${connected} are connected, by ${calls.length} calls between teams. The more sites call one, the higher its mountain.`;
}
list();
$("#pick").addEventListener("change", (e) => choose(e.target.value === "" ? -1 : Number(e.target.value)));

const dated = (month) => new Date(`${MAP.updated}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month, year: "numeric", timeZone: "UTC" });
$("#status").textContent = `Saved copy of ${dated("short")}`;
$("#about").append(
  el("h3", {}, "About this map"),
  el("p", {}, "The sites come from the challenge's ", el("a", { href: LIST.replace("raw.githubusercontent.com", "github.com").replace("/main/", "/blob/main/"), ...outside }, "public list"), " and its ", el("a", { href: MAP.source, ...outside }, "Connections Map"), "."),
  el("p", {}, "When it opens, it reads that list and asks every site whom it can call now. Your browser asks each site directly, so each site sees a visit. Calls between two sites of one team are left out."),
  el("p", {}, "The moving lights show who can call whom. They are not live traffic: a real call is private, between a visitor's browser and the site."),
  el("p", {}, "Made by ", el("a", { href: DESK, ...outside }, "Agent Customs"), "."));

const pause = $("#pause");
function setPaused(on) {
  paused = on; dirty = true;
  const word = on ? "Start the motion" : "Pause the motion";
  pause.replaceChildren(icon(on ? PLAY : PAUSE)); pause.setAttribute("aria-label", word); pause.title = word;
}
pause.addEventListener("click", () => setPaused(!paused));
for (const b of shadow.querySelectorAll("[data-to]")) b.addEventListener("click", () => view(b.dataset.to));

// ---- Live ------------------------------------------------------------------------------------------------
// The map asks by itself when it opens, until it is live; the button asks again.
$("#live").addEventListener("click", goLive);
async function goLive() {
  const button = $("#live"), status = $("#status");
  if (button.getAttribute("aria-busy") === "true") return;
  button.setAttribute("aria-busy", "true"); button.classList.remove("on");
  $("#live-word").textContent = "Asking";
  status.textContent = "Reading the list of sites";
  const joined = await readList().then(welcome, () => 0);
  if (joined) redraw();

  let heard = 0, done = 0;
  const known = new Set(calls.map(String)), found = [];
  const hear = (s, addresses) => {
    const i = sites.indexOf(s);
    done++;
    s.state = addresses ? 1 : -1;
    if (addresses) { heard++; s.seen = clock; }
    for (const to of new Set((addresses ?? []).map(siteAt))) {
      if (to < 0 || to === i || known.has(String([i, to])) || sameTeam(s, sites[to])) continue;
      known.add(String([i, to])); found.push([i, to]);
    }
    status.textContent = `${done} of ${sites.length} sites`;
    answered = true;
    if (first.delete(s) && !first.size) news();
  };
  let shown = 0;
  const news = () => {
    const more = found.slice(shown);
    shown = found.length;
    for (const [from, to] of more) { calls.push([from, to]); sites[to].fresh.add(from); }
    if (more.length) redraw();
  };
  // The connected sites first, and their news as soon as they have spoken: most of it comes from them.
  // Nobody is asked any more once the window is closed.
  const first = new Set(sites.filter((s) => s.linked));
  await askAll([...first, ...sites.filter((s) => !s.linked)], hear, { wanted: () => running });
  news();
  button.removeAttribute("aria-busy");
  if (!heard || done < sites.length) {
    for (const s of sites) s.state = 0;
    answered = true;
    $("#live-word").textContent = "Go live";
    status.textContent = done < sites.length ? `Saved copy of ${dated("short")}` : navigator.onLine ? "This website does not let the map ask other sites" : "You are offline";
    return;
  }
  live = true;
  button.classList.add("on");
  $("#live-word").textContent = "Live";
  button.title = "Ask the sites again";
  const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const added = [[joined, "new site"], [found.length, "new call"]].filter(([n]) => n).map(([n, word]) => `, ${n} ${word}${n === 1 ? "" : "s"}`).join("");
  status.textContent = `${heard} of ${sites.length} sites answered at ${time}${added}`;
}
// Takes what the list says now. A site the saved copy does not have yet gets the widest gap near a place of its own.
function welcome(rows) {
  const have = new Map(sites.map((s) => [s.key, s])), before = sites.length;
  for (const { name, site, about, team, agent } of rows) {
    const key = keyOf(site), s = have.get(key);
    if (s) { Object.assign(s, { about, team, agent }); continue; }
    if (sites.length >= 4096) break;
    let best = -1, place;
    for (let n = 1; n <= 60; n++) {
      const turn = [...key].reduce((sum, c) => (sum * 33 + c.charCodeAt(0) + n * 7919) % 1000003, n);
      const lon = ((turn % 997) / 997 * 2 - 1) * 2.9, lat = Math.asin(((turn % 991) / 991 * 2 - 1) * 0.85), at = ball(lon, lat);
      const room = Math.min(...sites.map((o) => 2 - 2 * (at[0] * o.ball[0] + at[1] * o.ball[1] + at[2] * o.ball[2])));
      if (room > best) { best = room; place = { lon, lat, ball: at }; }
    }
    const s_ = { name, site, about, team, agent, key, ...place };
    sites.push(s_); have.set(key, s_);
  }
  if (chosen >= 0) openPassport(sites[chosen]);
  return sites.length - before;
}
// After new sites or calls: heights, lines, names, list and the open passport.
function redraw() {
  weigh(); measure(); nameAll(); list();
  if (parts.land) { build(); printBelt(); }
  if (chosen >= 0) openPassport(sites[chosen]);
  if (running) resize();
}

// The wheel and touch never scroll the page behind the window.
dialog.addEventListener("wheel", (e) => { if (!e.target.closest("#passport, #pick")) e.preventDefault(); }, { passive: false });
dialog.addEventListener("close", () => { running = false; cancelAnimationFrame(coming); });
addEventListener("resize", () => { if (running) resize(); });
if (!gl) $(".foot").hidden = true;

// Which site on the map an address belongs to: the longest address on the map that it starts with.
export function siteAt(address) {
  let key;
  try { key = keyOf(address); } catch { return -1; }
  for (; key; key = key.slice(0, key.lastIndexOf("/", key.length - 2) + 1)) {
    const i = sites.findIndex((s) => s.key === key);
    if (i >= 0) return i;
  }
  return -1;
}

// Draw until the window closes. It may already be closed again by the time the graphics card is ready.
async function run() {
  await (ready ||= prepare());
  if (!running) return;
  cancelAnimationFrame(coming);
  coming = requestAnimationFrame((now) => { last = now; frame(now); });
  if (!intro) return;
  // First the flat map everyone knows, then it rolls up into a planet.
  intro = false;
  setTimeout(() => view("planet", 3000), 1100);
}
let intro = false;

/** Open the window on the passport of the site at this address, or on the whole planet when it is not on the map. */
export function openPlanet(address) {
  if (dialog.open) return;
  dialog.showModal();
  canvas.focus({ preventScroll: true });
  running = true;
  if (fresh) {
    own = siteAt(address);
    const front = sites[own] ?? sites.find((s) => s.in.length === most);
    intro = Boolean(gl) && !still.matches;
    cam.yaw = -front.lon; cam.pitch = lean(front); cam.k = intro ? 0 : 1;
    dialog.dataset.view = intro ? "flat" : "planet";
    setPaused(!intro);
    choose(innerWidth <= 860 ? -1 : own, { move: false });
  }
  resize();
  fresh = false;
  if (gl) run();
  // Asked once the planet is ready, so the two do not slow each other down. With a data saver on, it waits for the button.
  if (!live && !navigator.connection?.saveData) Promise.resolve(ready).then(goLive);
}
