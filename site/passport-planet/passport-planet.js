// Passport Planet: adds a "See the map" button to a website with one line.
//   <script type="module" src="passport-planet/passport-planet.js"></script>
// Options, all on that line:
//   data-side="right"           the button sits at the right edge; the left is the default
//   data-label="Who calls us"   other words on the button
//   data-site="https://..."     your address on the map, when it differs from the page's own
// To open the map from a link or button of your own, give it the attribute data-passport-planet. Then no button is added.
// The planet itself loads only when a visitor presses the button.
const tag = [...document.scripts].find((s) => s.src === import.meta.url);
const { side = "left", label = "See the map", site = "" } = tag?.dataset ?? {};

async function open() {
  try {
    const { openPlanet } = await import("./planet.js");
    openPlanet(site || location.href);
    return true;
  } catch (error) {
    console.error("Passport Planet:", error);
    return false;
  }
}

const own = document.querySelectorAll("[data-passport-planet]");
for (const opener of own) {
  opener.addEventListener("click", async (event) => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    opener.setAttribute("aria-busy", "true");
    // A link still leads where it says when the planet cannot load.
    if (!(await open()) && opener.href) location.assign(opener.href);
    opener.removeAttribute("aria-busy");
  });
}
if (!own.length) addButton();

function addButton() {
  const host = document.createElement("passport-planet");
  const shadow = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
  :host { all: initial; }
  button { position: fixed; z-index: 9000; bottom: 20px; ${side === "right" ? "right" : "left"}: 20px; display: inline-flex; align-items: center; gap: 9px; min-height: 46px; padding: 0 17px 0 12px;
    border: 1px solid #ece4d338; border-radius: 23px; background: #0c1d18; color: #ece4d3; font: 500 15px/1 system-ui, -apple-system, "Segoe UI", sans-serif; cursor: pointer; box-shadow: 0 8px 24px -8px #0009;
    transition: transform 160ms cubic-bezier(.23, 1, .32, 1), border-color 160ms ease; }
  button:hover { border-color: #c8f03c; transform: translateY(-1px); }
  button:active { transform: scale(.98); }
  button:focus-visible { outline: 2px solid #c8f03c; outline-offset: 3px; box-shadow: 0 0 0 3px #0c1d18; }
  button[aria-busy="true"] { cursor: progress; }
  svg { width: 26px; height: 26px; fill: none; stroke: #c8f03c; stroke-width: 1.5; stroke-linecap: round; }
  button:hover .ring { transform: rotate(12deg); }
  .ring { transform-origin: 14px 14px; transition: transform 300ms cubic-bezier(.23, 1, .32, 1); }
  @media (prefers-reduced-motion: reduce) { button, .ring { transition: none; } }
  @media print { button { display: none; } }`);
  shadow.adoptedStyleSheets = [sheet];

  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 28 28");
  icon.setAttribute("aria-hidden", "true");
  for (const [d, name] of [["M14 6.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M8.2 11h11.6M6.9 14.6h6M9 18.6h10"], ["M20.6 11.1c3.4-.2 5.5.5 5.6 1.7c.2 1.9-4.8 4.3-11.3 5.3S3.2 18.3 3 16.4c-.1-1 1.3-2.2 3.7-3.3", "ring"]]) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    if (name) path.setAttribute("class", name);
    icon.append(path);
  }
  const words = document.createElement("span");
  words.textContent = label;
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-haspopup", "dialog");
  button.append(icon, words);
  button.addEventListener("click", async () => {
    button.setAttribute("aria-busy", "true");
    words.textContent = await open() ? label : "The map did not load";
    button.removeAttribute("aria-busy");
  });
  shadow.append(button);
  document.body.append(host);
}
