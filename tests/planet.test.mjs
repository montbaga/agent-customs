// The little planet in the header: it opens the Connections Map, and asks other sites only once it is open.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MAP } from "../site/passport-planet/map-data.js";
import { callsIn, listIn, partnersIn } from "../site/passport-planet/live.js";

const read = (file) => readFile(new URL(`../site/${file}`, import.meta.url), "utf8");

test("the planet in the header is a real link, and this site is on its map", async () => {
  const page = await read("index.html");
  assert.match(page, /<a class="nav-planet" href="https:\/\/worldwideagenticweb\.org\/connections-map\/" data-passport-planet/);
  const [, site] = page.match(/passport-planet\/passport-planet\.js" data-site="([^"]+)"/);
  assert.ok(JSON.stringify(MAP).includes(new URL(site).host + new URL(site).pathname.replace(/\/$/, "")));
});

test("no other site is asked before a visitor opens the planet", async () => {
  const [button, planet] = await Promise.all(["passport-planet.js", "planet.js"].map((file) => read(`passport-planet/${file}`)));
  assert.doesNotMatch(button, /\bfetch\(|^import |live\.js/m);
  assert.doesNotMatch(planet, /\bfetch\(/);
  // Only goLive asks, and only opening the planet or its button starts it.
  assert.doesNotMatch(planet.split("async function goLive()")[0].replace(/^import .*$/m, ""), /readList\(|askAll\(/);
  assert.match(await read("privacy.html"), /Nothing is asked until you open it/);
});

test("live calls are the addresses in tools lists and links.json, not addresses named in a text", () => {
  const partner = "https://partner.example/agent_network.json";
  assert.deepEqual(callsIn({ tools: [{ name: "a", instructions: "See https://other.example/", tools: ["b", partner] }] }), [partner]);
  assert.deepEqual(partnersIn({ networks: { desk: { slot: partner, empty: "" } } }), [partner]);
});

test("the map holds together: every team once, every call between two different sites", () => {
  assert.ok(MAP.sites.length > 400 && MAP.calls.length > 200);
  assert.equal(new Set(MAP.sites.map((s) => s.site)).size, MAP.sites.length);
  for (const [from, to] of MAP.calls) assert.ok(MAP.sites[from] && MAP.sites[to] && from !== to, `${from} to ${to}`);
});

test("the live list gives https sites only, as plain text", () => {
  const rows = listIn("|https://one.example/|One\u202e|About|Team|[Link](https://one.example/n.json)|\n|http://two.example/|Two|About|Team|-|\n|https://192.168.1.1/|Three|About|Team|-|");
  assert.deepEqual(rows, [{ name: "One", site: "https://one.example/", about: "About", team: "Team", agent: "https://one.example/n.json" }]);
});
