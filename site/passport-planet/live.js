// Live mode, used when a visitor opens the map: reads the challenge's public list of websites, then asks
// each site, right now, for the public files that say whom it calls. Cognizant's kit makes every agent site
// publish them for other sites' pages to read (MVP spec, section 3.3): the network file, whose address is in
// the list, agent-manifest.json, and links.json with the addresses of partners.
// Everything read here was written by strangers. It is only ever shown as plain text.

export const LIST = "https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/docs/agentic_websites.md";
const LIMIT = 3e6, MOST = 2000;

async function read(url, signal = AbortSignal.timeout(8000)) {
  if (new URL(url).protocol !== "https:") throw new Error("not https");
  const answer = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-cache", signal });
  if (!answer.ok) throw new Error(String(answer.status));
  const text = await answer.text();
  if (text.length > LIMIT) throw new Error("too large");
  return text;
}
const readJson = async (url, signal) => JSON.parse(await read(url, signal));

/** The first https address in a text, when it is one on the public internet. Else an empty string. */
export function publicAddress(text = "") {
  try {
    const url = new URL(text.match(/https:\/\/[^\s)\]<>|"]+/)[0]);
    const name = url.hostname;
    return !name.includes(".") || /^[\d.]+$|^\[|\.(local|localhost|internal|lan|home|test)$/.test(name) ? "" : url.href;
  } catch { return ""; }
}

/** One spelling for an address: no www, no index page, no capitals, one slash at the end. */
export function keyOf(address) {
  const { host, pathname } = new URL(address);
  return `${host.replace(/^www\./, "")}${pathname}`.toLowerCase().replace(/[^/]*\.html?$/, "").replace(/\/*$/, "/");
}

// Names and descriptions: no invisible or direction-changing characters, no Markdown, a sensible length.
const plain = (text, most) => {
  const t = text.replace(/\p{C}/gu, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[`*]/g, "").trim();
  return t.length > most ? `${t.slice(0, most - 1).trimEnd()}…` : t;
};

/** The websites in the challenge's list, one for each address. */
export function listIn(markdown) {
  const found = new Map();
  for (const line of markdown.split("\n")) {
    const [, address, name, about, team, agent] = line.split(/(?<!\\)\|/).map((cell) => cell.trim());
    const site = publicAddress(address);
    if (!site || !name || found.size >= MOST || found.has(keyOf(site))) continue;
    found.set(keyOf(site), { name: plain(name, 80), site, about: plain(about ?? "", 260), team: plain(team ?? "", 60), agent: publicAddress(agent) });
  }
  return [...found.values()];
}
export const readList = async () => listIn(await read(LIST));

/** Whether one team made both sites. Calls between a team's own sites are left out. */
export function sameTeam(a, b) {
  const team = (s) => (s.team ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  // On workers.dev the account is the part before it: shop.account.workers.dev
  const owner = (s) => new URL(s.site).host.replace(/^www\./, "").replace(/^[^.]+\.([^.]+\.workers\.dev)$/, "$1");
  return (team(a) !== "" && team(a) === team(b)) || owner(a) === owner(b);
}

const isAddress = (value) => typeof value === "string" && /^https:\/\//i.test(value);

/** The addresses an agent can really call: the ones in a tools list. An address that is only mentioned in a text does not count. */
export function callsIn(network) {
  const found = new Set();
  (function walk(value, depth) {
    if (!value || typeof value !== "object" || depth > 12) return;
    if (Array.isArray(value.tools)) value.tools.filter(isAddress).forEach((address) => found.add(address));
    Object.values(value).forEach((inner) => walk(inner, depth + 1));
  })(network, 0);
  return [...found];
}

/** The partner addresses a site publishes in links.json. */
export const partnersIn = (links) => Object.values(links?.networks ?? {}).flatMap((slots) => Object.values(slots ?? {})).filter(isAddress);

/**
 * Every address this site can call. Fails when the site does not answer.
 * With the network's address from the list, two small files are enough. Without it, or when all is asked
 * for, the site's manifest names the network files. A site has 8 seconds for everything together.
 */
export async function askSite({ site, agent }, all = false) {
  const signal = AbortSignal.timeout(8000);
  const page = new URL(site), home = new URL(/\/[^/]*\.[^/]*$/.test(page.pathname) ? "./" : `${page.pathname.replace(/\/*$/, "/")}`, page);
  const links = readJson(new URL("links.json", home), signal).then(partnersIn).catch(() => []);
  const listed = agent ? readJson(agent, signal).then(callsIn).catch(() => null) : null;
  const named = async () => {
    const { networks } = await readJson(new URL("agent-manifest.json", home), signal);
    const files = (Array.isArray(networks) ? networks : []).map((n) => n?.hocon).filter((f) => typeof f === "string").slice(0, 8);
    return (await Promise.allSettled(files.map((f) => readJson(new URL(f, home), signal)))).flatMap((n) => callsIn(n.value));
  };
  const first = await listed;
  const more = all || !first ? await named().catch((error) => { if (!first) throw error; return []; }) : [];
  return [...new Set([...await links, ...(first ?? []), ...more])];
}

/**
 * Ask many sites, a good number at a time, in the order given. told(site, addresses) hears each answer;
 * addresses is null without one. Stops as soon as wanted() says no.
 */
export async function askAll(sites, told, { all = false, wanted = () => true } = {}) {
  let next = 0;
  await Promise.all(Array.from({ length: 160 }, async () => {
    while (next < sites.length && wanted()) {
      const site = sites[next++];
      told(site, await askSite(site, all).catch(() => null));
    }
  }));
}
