// The window's styles, as text, so they load under any site's security policy. Sizes are in px,
// because rem would follow the host page's own root size.
export const STYLE = `
/* Passport Planet's window. It lives in a shadow tree: nothing here reaches the host page, and nothing there reaches in. */
:host { all: initial; }
* { box-sizing: border-box; }
.view { --c1: #0c1d18; --c2: #ece4d3; --c3: #c8f03c; --on-c3: #0c1d18; --c3-ink: #3d6b0a; --halo: #07120f;
  --sans: "Planet Sans", "Geist", system-ui, -apple-system, "Segoe UI", sans-serif; --mono: "Planet Mono", "Geist Mono", ui-monospace, "Cascadia Mono", Consolas, monospace; --ease-out: cubic-bezier(.23, 1, .32, 1);
  --ink: var(--c2); --muted: color-mix(in oklab, var(--c2) 72%, var(--c1)); --accent: var(--c3); --line-2: color-mix(in oklab, var(--c2) 20%, transparent); --tint: var(--c2); --card: #0a1813; --line: color-mix(in oklab, var(--c2) 12%, transparent); --edge: color-mix(in oklab, var(--c3) 42%, transparent); --shine: color-mix(in oklab, var(--c3) 20%, transparent);
  position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; overscroll-behavior: contain;
  background: var(--halo); color: var(--ink); color-scheme: dark; font: 400 16px/1.6 var(--sans); -webkit-font-smoothing: antialiased; }
.view:not([open]) { display: none; }
.view[open] { animation: arrive 260ms ease; }
@keyframes arrive { from { opacity: 0; } }
/* On the flat paper map the words turn to ink, in step with the planet rolling up. */
.view[data-view="flat"] { --ink: var(--c1); --muted: color-mix(in oklab, var(--c1) 76%, var(--c2)); --accent: var(--c3-ink); --line-2: color-mix(in oklab, var(--c1) 26%, transparent); --tint: var(--c1); --halo: var(--c2); color-scheme: light;
  --card: #f1ead9; --line: color-mix(in oklab, var(--c1) 14%, transparent); --edge: color-mix(in oklab, var(--c3-ink) 50%, transparent); --shine: color-mix(in oklab, var(--c1) 24%, transparent); }

h2, h3, p { margin: 0; font-weight: 500; }
p { font-weight: 400; }
a { color: inherit; }
[hidden] { display: none !important; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 6px; }
button, .button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 46px; padding: 0 20px; border: 1px solid transparent; border-radius: 12px; color: var(--ink); background: transparent;
  font: 500 15px/1 var(--sans); letter-spacing: -.005em; text-decoration: none; cursor: pointer; transition: transform 160ms var(--ease-out), background-color 160ms ease, border-color 160ms ease; }
button svg { width: 17px; height: 17px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
button:active, .button:active { transform: translateY(1px) scale(.98); }
.ghost { border-color: var(--line-2); }
.small { min-height: 38px; padding: 0 13px; font-size: 14px; border-radius: 9px; }
@media (hover: hover) and (pointer: fine) { .ghost:hover { border-color: color-mix(in oklab, var(--tint) 45%, transparent); background-color: color-mix(in oklab, var(--tint) 8%, transparent); } }

#sky { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; }
#sky:active { cursor: grabbing; }
#sky.over-site { cursor: pointer; }
#sky:focus-visible { outline-offset: -4px; }

.head, .foot, #labels { transition: color 700ms ease; }
.head { position: absolute; left: clamp(20px, 3vw, 48px); top: clamp(16px, 3vh, 36px); width: min(380px, calc(100% - 40px)); pointer-events: none; }
.head a, .head label { pointer-events: auto; }
.brand { min-height: 44px; display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 500; letter-spacing: -.01em; }
.brand svg { width: 32px; height: 32px; margin-left: -3px; fill: none; stroke: var(--accent); stroke-width: 1.3; stroke-linecap: round; }
.head h2 { margin-top: clamp(8px, 2.4vh, 28px); font-size: clamp(30px, 3.1vw, 46px); line-height: 1.04; letter-spacing: -.035em; text-wrap: balance; }
.head em { display: block; margin-top: 4px; font: 560 .82em/1.04 var(--mono); letter-spacing: .04em; text-transform: uppercase; color: var(--accent); }
.head em::after { content: " <<" / ""; opacity: .5; }
.lead { margin-top: 16px; max-width: 27ch; font-size: 17px; line-height: 1.5; color: var(--muted); }
.pick { display: grid; gap: 6px; margin-top: 20px; width: min(260px, 100%); font-size: 13px; color: var(--muted); }
/* The list of sites is a piece of the belt: two fine lines, and machine-readable type between them. */
.pick select { width: 100%; min-height: 44px; padding: 0 10px; border: 0; border-block: 1px solid var(--edge); border-radius: 0; color: var(--accent); background: color-mix(in oklab, var(--card) 82%, transparent); font: 600 14px/1 var(--mono); text-transform: uppercase; cursor: pointer; }
.pick option, .pick optgroup { color: var(--ink); background: var(--card); }
@supports (appearance: base-select) {
  .pick select, .pick select::picker(select) { appearance: base-select; }
  .pick select { display: flex; align-items: center; gap: 8px; transition: border-color 160ms ease, box-shadow 160ms ease; }
  .pick select:hover, .pick select:open { border-color: var(--accent); box-shadow: 0 0 22px -6px var(--shine); }
  .pick select > button { all: unset; display: flex; flex: 1; min-width: 0; }
  .pick selectedcontent { display: flex; flex: 1; align-items: baseline; min-width: 0; }
  .pick select::picker-icon { font-size: 10px; color: var(--accent); transition: rotate 200ms var(--ease-out); }
  .pick select:open::picker-icon { rotate: 180deg; }
  .pick select::picker(select) { width: 330px; max-width: calc(100vw - 40px); max-height: min(440px, 52vh); margin-top: 8px; padding: 6px 0; border: 1px solid var(--edge); border-radius: 12px; color: var(--ink); background: var(--card); box-shadow: 0 0 44px -8px var(--shine), 0 24px 60px -20px #000a;
    overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--edge) transparent; }
  .pick optgroup { padding: 8px 0 4px; font: 500 12px/1.4 var(--sans); text-transform: none; text-indent: 8px; color: var(--muted); }
  .pick optgroup > option { margin-top: 2px; text-indent: 0; }
  .pick option { display: flex; align-items: baseline; gap: 0; min-height: 36px; padding: 9px 14px; font: 500 13px/18px var(--mono); text-transform: uppercase; color: var(--ink); background: none; cursor: pointer; }
  .pick option::checkmark { display: none; }
  .pick option:is(:hover, :focus-visible) { outline: 0; color: var(--accent); background: color-mix(in oklab, var(--accent) 12%, transparent); }
  .pick option:checked { color: var(--accent); box-shadow: 3px 0 0 var(--accent) inset; }
  .name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .run { flex: 1 1 24px; min-width: 24px; height: 18px; margin: 0 6px; overflow: hidden; word-break: break-all; opacity: .32; }
  .run::before { content: "<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<" / ""; }
  .pick select .run { height: 14px; }
  .pick option .run { height: 18px; }
}

.foot { position: absolute; left: clamp(20px, 3vw, 48px); bottom: clamp(14px, 2.6vh, 28px); display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; max-width: calc(100% - 460px); }
.views { display: inline-flex; padding: 3px; border: 1px solid var(--edge); border-radius: 22px; background: color-mix(in oklab, var(--card) 82%, transparent); }
.views button { min-height: 36px; border-radius: 18px; }
.views button[aria-pressed="true"] { color: var(--on-c3); background: var(--c3); }
/* Round controls are drawn like the cities on the planet: a ring with a mark in it. */
.round { width: 44px; min-height: 44px; padding: 0; border-color: var(--edge); border-radius: 50%; color: var(--ink); background-color: color-mix(in oklab, var(--card) 82%, transparent); }
.round svg { width: 20px; height: 20px; stroke-linejoin: round; }
.round:focus-visible, .go-live:focus-visible, .views button:focus-visible { border-radius: 22px; }
.go-live { gap: 9px; min-height: 44px; padding: 0 18px 0 15px; border-color: var(--edge); border-radius: 22px; background-color: color-mix(in oklab, var(--card) 82%, transparent); }
.lamp { width: 9px; height: 9px; border: 1.5px solid var(--accent); border-radius: 50%; }
.go-live.on .lamp { background: var(--accent); box-shadow: 0 0 10px var(--accent); }
.go-live[aria-busy="true"] { cursor: progress; }
.go-live[aria-busy="true"] .lamp { animation: ask 700ms ease-in-out infinite alternate; }
@keyframes ask { to { background: var(--accent); box-shadow: 0 0 12px var(--accent); } }
@media (hover: hover) and (pointer: fine) { .round:hover, .go-live:hover { color: var(--accent); border-color: var(--accent); box-shadow: 0 0 22px -6px var(--shine); } }
.status { font: 500 13px/1.4 var(--mono); color: var(--muted); }
.about { position: fixed; inset: auto auto 92px clamp(20px, 3vw, 48px); width: min(380px, calc(100vw - 40px)); margin: 0; padding: 16px 20px 18px; border: 1px solid var(--edge); border-radius: 18px; color: var(--ink); background: var(--card); box-shadow: 0 0 44px -8px var(--shine), 0 24px 60px -20px #000a; font-size: 14px; line-height: 1.5; }
.about h3 { font-size: 16px; }
.about p { margin-top: 8px; color: var(--muted); }
.about a { color: var(--accent); }
.shut { position: absolute; right: clamp(16px, 2.4vw, 36px); top: clamp(16px, 3vh, 36px); }

/* Names on the planet */
#labels { position: absolute; inset: 0; overflow: hidden; pointer-events: none; color: var(--ink); }
#labels span { position: absolute; left: 0; top: 0; white-space: nowrap; font: 500 13px/1.2 var(--sans); opacity: 0; transition: opacity 200ms ease; will-change: transform;
  text-shadow: 0 0 3px var(--halo), 0 0 3px var(--halo), 0 0 6px var(--halo), 0 0 10px var(--halo); }
#labels span.on { opacity: 1; }
#labels span.chosen { color: var(--accent); font-size: 16px; }

/* ---- The passport ------------------------------------------------------------------- */
/* A piece of the planet at night: the same ink, engraved lines and lime light. On the paper map it is paper too. */
#passport { position: absolute; right: clamp(16px, 2.4vw, 36px); top: calc(50% + 30px); translate: 0 -50%; width: 388px; max-height: calc(100% - 100px); overflow: hidden auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--edge) transparent;
  padding: 0 22px; border: 1px solid var(--edge); border-radius: 18px; color: var(--ink); background: var(--card); box-shadow: 0 0 70px -10px var(--shine), 0 30px 70px -30px #000c; transition: color 700ms ease, background-color 700ms ease, border-color 700ms ease; }
#passport.turn { animation: page-turn 420ms var(--ease-out); }
@keyframes page-turn { from { opacity: 0; transform: perspective(1200px) rotateY(-24deg) translateX(20px); } }
.portrait { display: block; width: calc(100% + 44px); margin: 0 -22px; -webkit-mask: linear-gradient(#000 78%, transparent); mask: linear-gradient(#000 78%, transparent); }
.portrait .relief { fill: var(--card); stroke-width: 1.7; }
.portrait .peak { stop-color: var(--accent); }
.portrait .plain { stop-color: color-mix(in oklab, var(--ink) 58%, var(--card)); }
.portrait .flight { fill: none; stroke: var(--accent); stroke-width: 1.3; }
.portrait .town { fill: var(--card); stroke: var(--ink); stroke-width: 1.4; }
.portrait .here { fill: var(--card); stroke: var(--accent); stroke-width: 2.6; }
.portrait .here-dot { fill: var(--accent); }
.passport-kind { margin-top: 2px; font: 500 12px/1.3 var(--mono); color: var(--muted); }
#passport h2 { margin-top: 4px; font-size: 24px; line-height: 1.14; letter-spacing: -.025em; overflow-wrap: anywhere; }
.card-close { position: absolute; z-index: 2; right: 8px; top: 8px; width: 44px; min-height: 44px; padding: 0; color: var(--muted); }
.card-close:hover { color: var(--accent); }
.passport-facts { display: grid; grid-template-columns: 1fr 1fr 1.3fr; margin: 12px 0 0; border-block: 1px solid var(--line); }
.passport-facts div { padding: 9px 0; }
.passport-facts dt { font-size: 12px; line-height: 1.5; color: var(--muted); }
.passport-facts dd { margin: 0; font-weight: 500; line-height: 1.3; }
#passport h3 { margin-top: 12px; font-size: 14px; }
.passport-about { margin-top: 6px; font-size: 13.5px; line-height: 1.45; color: var(--muted); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; }
.passport-none { margin-top: 4px; font-size: 14px; line-height: 1.5; color: var(--muted); }

/* Visas glow in one ink, the lime of the flights they stand for. */
.visas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 8px; margin: 8px 0 0; padding: 0; list-style: none; }
.visas button { width: 100%; min-height: 0; aspect-ratio: 1; padding: 0; border-radius: 50%; rotate: var(--lean); color: color-mix(in oklab, var(--accent) 84%, var(--card)); }
.visas svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.5; overflow: visible; }
.visas text { fill: var(--ink); stroke: none; font: 600 9.5px/1 var(--mono); text-anchor: middle; }
.visas .fresh { background: color-mix(in oklab, var(--accent) 20%, transparent); box-shadow: 0 0 18px -4px var(--accent); }
#passport.turn .visas button { animation: visa 340ms var(--ease-out) backwards; animation-delay: calc(220ms + var(--n) * 55ms); }
@keyframes visa { from { opacity: 0; transform: scale(2.2); } 70% { opacity: 1; } }
@media (hover: hover) and (pointer: fine) { .visas button:hover { transform: scale(1.06); color: var(--accent); background: color-mix(in oklab, var(--accent) 12%, transparent); } .visas button:hover text { fill: var(--accent); } }

.calls { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0; padding: 0; list-style: none; }
.calls button { min-height: 32px; padding: 0 11px; font-size: 13px; border-color: color-mix(in oklab, var(--accent) 40%, transparent); border-radius: 8px; }
@media (hover: hover) and (pointer: fine) { .calls button:hover { color: var(--accent); border-color: var(--accent); } }
.passport-go { display: flex; gap: 8px; margin-top: 14px; }
.passport-go .button { flex: 1; min-height: 44px; padding: 0 12px; }
.primary { color: var(--on-c3); background: var(--c3); }
@media (hover: hover) and (pointer: fine) { .primary:hover { background: color-mix(in oklab, var(--c3) 84%, #fff); } }
.passport-fine { margin-top: 8px; font-size: 12px; line-height: 1.45; color: var(--muted); }
.passport-mrz { margin: 12px 0 14px; padding: 7px 0; border-block: 1px solid var(--edge); font: 600 12px/1.6 var(--mono); white-space: pre; overflow: hidden; color: var(--accent); }

/* ---- Phones: the passport becomes a sheet at the bottom ------------------------------- */
@media (max-width: 860px) {
  .brand { padding-right: 60px; }
  .card-close svg { rotate: 90deg; }
  .head h2 { margin-top: 2px; font-size: 26px; }
  .head em { display: inline; }
  .lead { margin-top: 8px; font-size: 15px; max-width: none; }
  .pick { margin-top: 12px; }
  .pick > span { position: absolute; clip-path: inset(50%); }
  .foot { max-width: calc(100% - 40px); gap: 8px; }
  .views button { padding: 0 10px; }
  .go-live { padding: 0 13px 0 11px; gap: 7px; }
  .status { flex: 1 1 180px; }
  .has-passport :is(.foot, .lead, .pick) { display: none; }
  #passport { top: auto; bottom: 0; right: 0; left: 0; translate: none; width: auto; max-height: 50%; border-radius: 18px 18px 0 0; }
  @keyframes page-turn { from { opacity: 0; transform: translateY(40px); } }
}
@media (prefers-reduced-motion: reduce) {
  .view[open], #passport.turn, #passport.turn .visas button, .lamp { animation: none !important; }
  .head, .foot, #labels, #passport { transition: none; }
}
`;
