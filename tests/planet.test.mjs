// The little planet in the header: it opens the Connections Map, and asks other sites only once it is open.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { MAP } from "../site/passport-planet/map-data.js";
import { callsIn, partnersIn } from "../site/passport-planet/live.js";

const read = (file) => readFile(new URL(`../site/${file}`, import.meta.url), "utf8");

test("the planet in the header is a real link, and this site is on its map", async () => {
  const page = await read("index.html");
  assert.match(page, /<a class="nav-planet" href="https:\/\/worldwideagenticweb\.org\/connections-map\/" data-passport-planet/);
  const [, site] = page.match(/passport-planet\/passport-planet\.js" data-site="([^"]+)"/);
  assert.ok(JSON.stringify(MAP).includes(new URL(site).host + new URL(site).pathname.replace(/\/$/, "")));
});

test("no other site is asked before a visitor opens the planet", async () => {
  for (const file of ["passport-planet.js", "planet.js"]) {
    const code = await read(`passport-planet/${file}`);
    assert.doesNotMatch(code, /\bfetch\(/);
    assert.doesNotMatch(code, /^import .*live\.js/m);
  }
  assert.match(await read("privacy.html"), /Nothing is asked until you open it/);
});

test("live calls are the addresses in tools lists and links.json, not addresses named in a text", () => {
  const partner = "https://partner.example/agent_network.json";
  assert.deepEqual(callsIn({ tools: [{ name: "a", instructions: "See https://other.example/", tools: ["b", partner] }] }), [partner]);
  assert.deepEqual(partnersIn({ networks: { desk: { slot: partner, empty: "" } } }), [partner]);
});
