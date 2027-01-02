// Builds map-data.js, the saved copy the planet starts from, out of three public sources:
//   1. the challenge's list of websites (every team),
//   2. the official Connections Map (Devpost numbers, subjects, and the calls it knows),
//   3. the sites themselves: whom does each one call?
// Calls between two sites of one team are left out. Sites keep their place on the planet from day to day.
//   node tools/map-data.mjs [folder of the add-on] [--new-places]
// Writes only when something changed, and not at all when too little could be read.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const args = process.argv.slice(2), anew = args.includes("--new-places");
const DIR = path.resolve(args.find((a) => !a.startsWith("--")) ?? fileURLToPath(new URL("..", import.meta.url)));
const OUT = path.join(DIR, "map-data.js");
const SOURCE = "https://worldwideagenticweb.org/connections-map/";
const HOME = "montbaga.github.io/agent-customs/"; // placed at the front of the planet

const { askAll, keyOf, publicAddress, readList, sameTeam } = await import(pathToFileURL(path.join(DIR, "live.js")));
const { MAP: before } = await import(pathToFileURL(OUT));

const [list, page] = await Promise.all([readList(), fetch(SOURCE).then((r) => {
  if (!r.ok) throw new Error(`The Connections Map answered ${r.status}`);
  return r.text();
})]);
const found = page.match(/window\.WWAW_CONNECTIONS = (\{[\s\S]*?\});?<\/script>/);
if (!found) throw new Error("The map page no longer carries WWAW_CONNECTIONS. Nothing written.");
const official = JSON.parse(found[1]);

// Every site once. A site on the Connections Map is the listed one with the same address, or else the same name.
const named = (name) => name.toLowerCase().split(/\s*[—–|]\s*|\s·\s|:\s|\s\+\s/)[0].replace(/[^\p{L}\p{N}]/gu, "");
const byKey = new Map(list.map((s) => [keyOf(s.site), s]));
const byNumber = new Map();
for (const [id, entry] of Object.entries(official.entries)) {
  const site = publicAddress(entry.site);
  if (!site) continue;
  let s = byKey.get(keyOf(site)) ?? list.find((l) => !l.id && named(l.name) === named(entry.title));
  if (!s) byKey.set(keyOf(site), s = { name: entry.title, site });
  Object.assign(s, { id, tags: official.tags[id] ?? [] });
  byNumber.set(id, s);
}

// Yesterday's order first, so the file changes as little as possible.
const old = new Map(before.sites.map((s, i) => [keyOf(s.site), i]));
const all = [...byKey.values()].sort((a, b) => (old.get(keyOf(a.site)) ?? 1e6) - (old.get(keyOf(b.site)) ?? 1e6));
if (all.length < 0.8 * before.sites.length) throw new Error(`Only ${all.length} sites, after ${before.sites.length}. Nothing written.`);

const index = new Map(all.map((s, i) => [keyOf(s.site), i]));
const whose = (address) => {
  for (let key = keyOf(address); key; key = key.slice(0, key.lastIndexOf("/", key.length - 2) + 1)) if (index.has(key)) return index.get(key);
  return -1;
};
const pairs = new Set();
const join = (from, to) => { if (from >= 0 && to >= 0 && from !== to && !sameTeam(all[from], all[to])) pairs.add(`${from},${to}`); };
for (const [to, { callers }] of Object.entries(official.references)) {
  for (const from of callers) if (byNumber.has(from) && byNumber.has(to)) join(all.indexOf(byNumber.get(from)), all.indexOf(byNumber.get(to)));
}

// Everybody is asked twice: one slow file does not make a call disappear for a day.
const spoke = new Set();
for (let turn = 0; turn < 2; turn++) {
  await askAll(all, (s, addresses) => {
    if (addresses) spoke.add(s);
    for (const a of addresses ?? []) { try { join(all.indexOf(s), whose(a)); } catch { /* not an address */ } }
  }, { all: true });
}
const silent = all.filter((s) => !spoke.has(s)), heard = spoke.size;
if (heard < 0.6 * all.length) throw new Error(`Only ${heard} of ${all.length} sites answered. Nothing written.`);
// A site that does not answer today keeps the calls it had.
for (const s of silent) {
  const was = old.get(keyOf(s.site));
  for (const [from, to] of before.calls) if (from === was) join(all.indexOf(s), index.get(keyOf(before.sites[to].site)) ?? -1);
}
const calls = [...pairs].map((p) => p.split(",").map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);

const places = layout();
const sites = all.map((s, i) => ({ name: s.name, site: s.site, ...(s.id ? { id: s.id, tags: s.tags } : {}), lon: places[i][0], lat: places[i][1] }));
const facts = (m) => JSON.stringify([m.sites, m.calls]);
console.log(`${sites.length} sites, ${heard} answered, ${calls.length} calls, ${new Set(calls.flat()).size} connected`);
if (facts(before) === facts({ sites, calls })) { console.log("Nothing changed."); process.exit(0); }

const today = new Date().toISOString().slice(0, 10);
const row = (x) => JSON.stringify(x);
await writeFile(OUT, `// Made by the map tool from the challenge's list, its Connections Map and the sites themselves. Do not edit by hand.
// lon and lat are places on the planet, in radians. calls are [from, to] positions in sites.
export const MAP = { updated: ${row(today)}, source: ${row(SOURCE)}, sites: [
${sites.map(row).join(",\n")}
], calls: [
${calls.map(row).join(",\n")}
] };
`);
console.log(`Written: ${OUT}`);

// Connected sites lie near their partners (calls pull like springs, sites push each other away). The others take
// the widest gaps that are left. A site that has a place keeps it. No chance: the same input gives the same planet.
function layout() {
  const LON = 2.9, LAT = 1.02, MID = [2.05, 0.86], n = all.length;
  let seed = 20261230;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const gap = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] + b[1]) / 2), a[1] - b[1]);
  const spot = (lon = LON, lat = LAT) => [(random() * 2 - 1) * lon, Math.asin((random() * 2 - 1) * Math.sin(lat))];
  const p = all.map((s) => { const i = old.get(keyOf(s.site)); return i === undefined || anew ? null : [before.sites[i].lon, before.sites[i].lat]; });
  const fixed = new Set(p.flatMap((at, i) => (at ? [i] : [])));
  const home = index.get(HOME);
  if (home !== undefined) { p[home] = [0, 0.2]; fixed.add(home); }

  const connected = [...new Set(calls.flat())], free = connected.filter((i) => !fixed.has(i));
  for (const i of free) p[i] = spot(...MID);
  const size = Math.sqrt(36 / connected.length), REACH = 0.62 * size, PUSH = 0.03 * size * size, REST = 0.3 * size;
  for (let step = 0; free.length && step < 2500; step++) {
    const cool = 0.05 * (1 - step / 2500) + 0.0008, f = new Map(free.map((i) => [i, [0, 0]]));
    const pull = (i, j, force) => {
      const c = Math.cos((p[i][1] + p[j][1]) / 2), dx = (p[i][0] - p[j][0]) * c, dy = p[i][1] - p[j][1], d = Math.hypot(dx, dy) + 1e-4;
      const by = force(d);
      f.get(i)[0] += (dx / d) * by / c; f.get(i)[1] += (dy / d) * by;
    };
    for (const i of free) for (const j of connected) if (i !== j && Math.abs(p[i][1] - p[j][1]) < REACH) pull(i, j, (d) => (d > REACH ? 0 : PUSH / (d * d)));
    for (const [a, b] of calls) for (const [i, j] of [[a, b], [b, a]]) if (f.has(i)) pull(i, j, (d) => (REST - d) * 1.1);
    for (const i of free) {
      const force = f.get(i), len = Math.hypot(...force) + 1e-9, move = Math.min(len * 0.02, cool);
      p[i] = [clamp(p[i][0] + (force[0] / len) * move, MID[0]), clamp(p[i][1] + (force[1] / len) * move, MID[1])];
    }
  }
  for (let i = 0; i < n; i++) {
    if (p[i]) continue;
    let best = -1;
    for (let t = 0; t < 400; t++) {
      const at = spot(), room = p.reduce((least, q) => (q ? Math.min(least, gap(at, q)) : least), 9);
      if (room > best) { best = room; p[i] = at; }
    }
  }
  return p.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]);
}
function clamp(x, most) { return Math.max(-most, Math.min(most, x)); }
