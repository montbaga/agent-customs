// Live mode: asks a site, right now, for the public files that say whom it calls. Cognizant's kit makes every
// agent site publish them for other sites' pages to read (MVP spec, section 3.3): agent-manifest.json names
// the network files, and links.json gives the addresses of partners. Loaded only when a visitor presses Go live.

const LIMIT = 3e6;
async function read(url) {
  if (url.protocol !== "https:") throw new Error("not https");
  const answer = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-cache", signal: AbortSignal.timeout(8000) });
  if (!answer.ok) throw new Error(String(answer.status));
  const text = await answer.text();
  if (text.length > LIMIT) throw new Error("too large");
  return JSON.parse(text);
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

/** Every address this site can call. Fails when the site does not answer with a manifest. */
export async function askSite(site) {
  const home = new URL(site.endsWith("/") ? site : `${site}/`);
  const manifest = await read(new URL("agent-manifest.json", home));
  const files = (Array.isArray(manifest.networks) ? manifest.networks : []).map((n) => n?.hocon).filter((f) => typeof f === "string").slice(0, 8);
  const [links, ...networks] = await Promise.allSettled([read(new URL("links.json", home)), ...files.map((f) => read(new URL(f, home)))]);
  return [...new Set([...partnersIn(links.value), ...networks.flatMap((n) => callsIn(n.value))])];
}
