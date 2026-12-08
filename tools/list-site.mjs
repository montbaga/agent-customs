// list-site.mjs: the listing robot. Turns a listing request into a pull request.
//
//   node tools/list-site.mjs              run by .github/workflows/list-site.yml on GitHub
//   npm run list-site -- --dry-run --address https://your-site.com/your_assistant
//   npm run list-site -- --dry-run --body-file request.md
//                                         try a request on your computer: prints the reply and
//                                         the new list, and changes nothing
//
// It reads only the "Network address" answer of the request. The address must pass the same rule
// as the link on the site (site/list-site.js), must not be on the list yet, and must inspect as
// Cleared or Cleared with conditions. Then it is added to tools/receipt-sites.json on the branch
// listing/issue-<number>, the pull request is opened, and the robot replies on the request.
// Git and gh run with fixed arguments and no shell. The only text from the request that is ever
// repeated is the address, after it passed the rule.

import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { DEMO_SAMPLES, LISTABLE_VERDICTS, listableAddress } from "../site/list-site.js";
import { inspectWeb } from "./inspect-local.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITES_FILE = path.join(ROOT, "tools", "receipt-sites.json");
const DESK = "https://montbaga.github.io/agent-customs/";
const BOT = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"];
const run = promisify(execFile);

/**
 * The "Network address" answer of a request made with the form.
 *
 * :param body: The issue text.
 * :return: The answer as typed (at most 500 characters), or "".
 */
export function requestedAddress(body) {
  const lines = String(body ?? "").slice(0, 20000).split(/\r?\n/);
  const start = lines.findIndex((line) => /^#{1,6}\s*Network address\s*$/i.test(line.trim()));
  if (start < 0) return "";
  for (const line of lines.slice(start + 1)) {
    const text = line.trim();
    if (/^#{1,6}\s/.test(text)) break;
    if (text) return text === "_No response_" ? "" : text.slice(0, 500);
  }
  return "";
}

/** True when the form's permission box is ticked. */
export function permissionGiven(body) {
  return /^\s*-\s*\[[xX]\]\s*I run this site/m.test(String(body ?? ""));
}

/**
 * The checks that need no network: the address, the permission box and the list.
 *
 * :param body: The issue text.
 * :param listed: The addresses already in tools/receipt-sites.json.
 * :return: {ok: true, network} or {ok: false, reason}.
 */
export function checkRequest(body, listed) {
  const typed = requestedAddress(body);
  if (!typed) return { ok: false, reason: "The request has no network address." };
  if (typed.toLowerCase().startsWith(DEMO_SAMPLES)) return { ok: false, reason: "Agent Customs' own samples are demonstrations, so they are not listed." };
  const network = listableAddress(typed);
  if (!network) {
    return { ok: false, reason: "The address is not a plain public https address. It should look like https://your-site.com/your_assistant, with no IP address, port, user name or unusual characters." };
  }
  if (!permissionGiven(body)) return { ok: false, network, reason: "The permission box is not ticked. Tick it if you run this site or have its owner's permission." };
  if (listed.includes(network)) return { ok: false, network, reason: "This address is already on the list, so it gets a signed stamp already." };
  return { ok: true, network };
}

/**
 * The list file with one more address, in the same layout.
 *
 * :param text: The contents of tools/receipt-sites.json.
 * :param network: The checked address.
 * :return: The new contents.
 */
export function withNetwork(text, network) {
  const data = JSON.parse(text);
  if (!Array.isArray(data.networks)) throw new Error("tools/receipt-sites.json has no networks list.");
  return `${JSON.stringify({ ...data, networks: [...data.networks, network] }, null, 2)}\n`;
}

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const git = async (...a) => (await run("git", a, { cwd: ROOT })).stdout.trim();
const gh = async (...a) => (await run("gh", a, { cwd: ROOT })).stdout.trim();
const clip = (text, max = 200) => {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

async function requestBody() {
  if (option("--address")) {
    return `### Network address\n\n${option("--address")}\n\n### Permission\n\n- [X] I run this site, or have its owner's permission to list it.\n`;
  }
  if (option("--body-file")) return readFile(option("--body-file"), "utf8");
  return process.env.ISSUE_BODY;
}

async function main() {
  const dryRun = args.includes("--dry-run");
  const issue = process.env.ISSUE_NUMBER || "";
  if (!dryRun && !/^\d+$/.test(issue)) throw new Error("ISSUE_NUMBER is missing.");
  const reply = async (text) => {
    if (dryRun) console.log(`Reply on the request:\n  ${text}`);
    else await gh("issue", "comment", issue, "--body", text);
  };

  const listText = await readFile(SITES_FILE, "utf8");
  const checked = checkRequest(await requestBody(), JSON.parse(listText).networks || []);
  if (!checked.ok) return reply(`Not listed yet. ${checked.reason}`);
  const { network } = checked;

  let report;
  try {
    report = await inspectWeb(network);
  } catch (error) {
    return reply(`Not listed yet. ${network} could not be inspected (${clip(error.message)}). Check that it is online and that other sites can read it, then edit this request to try again.`);
  }
  const { verdict } = report;
  if (!LISTABLE_VERDICTS.has(verdict.code)) {
    return reply(`Not listed yet. ${network} inspects as **${verdict.stamp}**: ${clip(verdict.summary, 300)} Only cleared networks are listed. The full report is at ${DESK}?inspect=${encodeURIComponent(network)}. Fix what it lists, then edit this request to try again.`);
  }

  const host = new URL(network).host;
  const title = `List ${host} (from #${issue || "0"})`;
  const prBody = [
    `Adds \`${network}\` to \`tools/receipt-sites.json\`, as asked in #${issue}.`,
    "",
    "Checked by the listing robot:",
    "- a plain public https address",
    "- not on the list before",
    `- inspected as **${verdict.stamp}** (fingerprint \`${report.identity?.short || "unknown"}\`)`,
    "",
    "After merging, the site publishes and \"Sign fresh stamps\" signs this network's stamp.",
    "",
    `Closes #${issue}`,
  ].join("\n");
  const next = withNetwork(listText, network);
  if (dryRun) {
    console.log(`Inspected ${network}: ${verdict.stamp}.\nWould open "${title}" with this tools/receipt-sites.json:\n${next}`);
    return reply(`Checked ${network}: public https address, not on the list yet, inspects as **${verdict.stamp}**. Opened (pull request link), which adds it to tools/receipt-sites.json. Nothing is signed until the maintainer merges it.`);
  }

  const branch = `listing/issue-${issue}`;
  await git("checkout", "-B", branch);
  await writeFile(SITES_FILE, next);
  await git("add", "tools/receipt-sites.json");
  await git(...BOT, "commit", "-m", title);
  await git("push", "--force", "origin", branch);
  let url = await gh("pr", "list", "--head", branch, "--state", "open", "--json", "url", "--jq", ".[0].url // empty");
  const updated = Boolean(url);
  try {
    if (updated) await gh("pr", "edit", url, "--title", title, "--body", prBody);
    else url = await gh("pr", "create", "--base", "main", "--head", branch, "--title", title, "--body", prBody);
  } catch (error) {
    await reply("Checked, but the pull request could not be opened. The maintainer can see why in the repository's Actions tab.");
    throw error;
  }
  await reply(`Checked ${network}: public https address, not on the list yet, inspects as **${verdict.stamp}**. ${updated ? "Updated" : "Opened"} ${url}, which adds it to tools/receipt-sites.json. Nothing is signed until the maintainer merges it.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
