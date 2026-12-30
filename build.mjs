// Studio.Kambli build: src/ and public/ in, dist/ out. Node 20+, no dependencies, no install step.
//
//   node build.mjs
//
// Static HTML for "/", one page per game ("/skybonk/" and so on) and a 404, all generated from
// src/data.js, and a page about ProcSDF from src/procsdf.mjs.
// Assets get content-hashed names and long-lived caching (see _headers); HTML revalidates.
// Share images and icons are pre-rendered by tools/render.mjs and committed; this script only copies them.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { experiments, filters, footer, games, lint, pagePath, site, tools } from "./src/content.mjs";
import * as procsdf from "./src/procsdf.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const PUB = join(ROOT, "public");
const OUT = join(ROOT, "dist");
const KB = 1024;

const warnings = new Set();
const warn = (m) => warnings.add(m);
const fail = (m) => { console.error(`\nBuild failed: ${m}\n`); process.exit(1); };

const problems = lint();
if (problems.length) fail(`content rules (spec 5):\n  ${problems.join("\n  ")}`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// ---------- output helpers ----------
const write = (rel, data) => {
  const p = join(OUT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, data);
};
const hash = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 10);
const emitted = new Map();
// Writes a file under a content-hashed name, once, and returns its URL.
const emit = (dir, file, buf) => {
  const key = `${dir}/${file}`;
  if (!emitted.has(key)) {
    const ext = extname(file);
    const url = `/${dir}/${file.slice(0, -ext.length)}.${hash(buf)}${ext}`;
    write(url.slice(1), buf);
    emitted.set(key, url);
  }
  return emitted.get(key);
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------- art: public/art/<name>-<width>.<webp|png|jpg> ----------
function dims(buf, ext) {
  if (ext === "png") return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (ext === "jpg") {
    for (let i = 2; i + 9 < buf.length;) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  if (ext === "webp") {
    const kind = buf.toString("ascii", 12, 16);
    if (kind === "VP8 ") return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") { const b = buf.readUInt32LE(21); return { w: (b & 0x3fff) + 1, h: ((b >>> 14) & 0x3fff) + 1 }; }
    if (kind === "VP8X") return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  }
  throw new Error(`cannot read the size of a .${ext} file`);
}

const artFiles = new Map();
for (const f of readdirSync(join(PUB, "art"))) {
  const m = /^(.+)-(\d+)\.(webp|png|jpg)$/.exec(f);
  if (!m) continue;
  if (!artFiles.has(m[1])) artFiles.set(m[1], new Map());
  const byWidth = artFiles.get(m[1]);
  if (!byWidth.has(+m[2])) byWidth.set(+m[2], {});
  byWidth.get(+m[2])[m[3]] = f;
}
const artCache = new Map();
// Every width of one piece of art, smallest first, each with its fallback file and WebP if there is one.
function variants(name) {
  if (artCache.has(name)) return artCache.get(name);
  const byWidth = artFiles.get(name);
  if (!byWidth) fail(`src/data.js refers to art "${name}", but public/art/ has no ${name}-<width> file`);
  const list = [...byWidth.entries()].sort((a, b) => a[0] - b[0]).map(([w, files]) => {
    const type = files.jpg ? "jpg" : files.png ? "png" : null;
    if (!type) fail(`public/art/${name}-${w} needs a PNG or JPEG next to its WebP`);
    const buf = readFileSync(join(PUB, "art", files[type]));
    const d = dims(buf, type);
    if (d.w !== w) fail(`public/art/${files[type]} is ${d.w} px wide, not ${w}`);
    const out = { w, h: d.h, fallback: { url: emit("art", files[type], buf), bytes: buf.length } };
    if (files.webp) {
      const wb = readFileSync(join(PUB, "art", files.webp));
      out.webp = { url: emit("art", files.webp, wb), bytes: wb.length };
    }
    return out;
  });
  artCache.set(name, list);
  return list;
}
const srcset = (list, pick) => list.map((v) => `${pick(v).url} ${v.w}w`).join(", ");
// A <picture> (or a plain <img> when there is no WebP) with srcset, sizes and intrinsic size.
// phoneArt: art to use at 720 px and below instead. The featured block is hidden on phones, so this makes
// its high-priority request fetch the same file the open entry in the phone stack shows.
function picture(name, { sizes, lazy = true, high = false, phoneArt = null, cls = "" }) {
  const list = variants(name);
  const sources = [];
  if (phoneArt) {
    const pl = variants(phoneArt);
    const ps = "calc(100vw - 40px)";
    const size = `width="${pl[0].w}" height="${pl[0].h}"`;
    if (pl.every((v) => v.webp)) sources.push(`<source media="(max-width: 720px)" type="image/webp" srcset="${srcset(pl, (v) => v.webp)}" sizes="${ps}" ${size}>`);
    sources.push(`<source media="(max-width: 720px)" srcset="${srcset(pl, (v) => v.fallback)}" sizes="${ps}" ${size}>`);
  }
  if (list.every((v) => v.webp)) sources.push(`<source type="image/webp" srcset="${srcset(list, (v) => v.webp)}" sizes="${sizes}">`);
  const v0 = list[0];
  const img = `<img${cls ? ` class="${cls}"` : ""} src="${v0.fallback.url}" srcset="${srcset(list, (v) => v.fallback)}" sizes="${sizes}" width="${v0.w}" height="${v0.h}" alt=""${lazy ? ' loading="lazy"' : ""}${high ? ' fetchpriority="high"' : ""} decoding="async">`;
  return sources.length ? `<picture>${sources.join("")}${img}</picture>` : img;
}
// The file a browser picks for a slot `css` px wide at 1x: for the budget report.
const pick1x = (name, css) => {
  const list = variants(name);
  const v = list.find((x) => x.w >= css) || list[list.length - 1];
  return { w: v.w, bytes: (v.webp || v.fallback).bytes };
};

// Rendered widths (spec 1.4): gutters 48 / 32 / 16, content capped at 1344, shelf 3 / 2 / 1 columns, 24 gap,
// featured art 1.62 : 1 with a 52 gap. Each value takes off the 4 px box borders.
const SIZES = {
  shelf: "(max-width: 720px) calc(100vw - 40px), (max-width: 1100px) calc(50vw - 52px), (max-width: 1440px) calc(33.33vw - 56px), 424px",
  feat: "(max-width: 900px) calc(100vw - 72px), (max-width: 1100px) calc(61.8vw - 80px), (max-width: 1440px) calc(61.8vw - 100px), 791px",
  back: "(max-width: 900px) calc(33.3vw - 33px), (max-width: 1440px) calc(12.7vw - 30px), 152px",
  tool: "(max-width: 720px) calc(100vw - 40px), (max-width: 900px) calc(100vw - 72px), (max-width: 1440px) calc(61.8vw - 64px), 826px",
  file: "(max-width: 720px) 104px, 172px",
  slice: "(max-width: 360px) 52px, 68px",
};

// ---------- clips: public/clips/<name>.mp4 (+ optional .webm), shown only when the data names them ----------
// The addresses of a clip as data attributes, for the script that plays it.
function clipData(g) {
  if (!g.clip) return "";
  const read = (ext) => {
    const p = join(PUB, "clips", `${g.clip}.${ext}`);
    return existsSync(p) ? readFileSync(p) : null;
  };
  const mp4 = read("mp4");
  if (!mp4) { warn(`${g.id}: clip "${g.clip}" is named in the data but public/clips/${g.clip}.mp4 is missing, so the still shows`); return ""; }
  let webm = read("webm");
  if (webm && webm.length >= mp4.length) webm = null; // WebM goes first only when it is smaller (spec 3.1)
  for (const [ext, b] of [["mp4", mp4], ["webm", webm]]) if (b && b.length > 600 * KB) warn(`${g.id}: ${g.clip}.${ext} is ${(b.length / KB).toFixed(0)} KB (600 KB max)`);
  return `${webm ? ` data-webm="${emit("clips", `${g.clip}.webm`, webm)}"` : ""} data-mp4="${emit("clips", `${g.clip}.mp4`, mp4)}"`;
}
function clipFor(g) {
  const data = clipData(g);
  return data && `<video class="clip" muted loop playsinline preload="none" disablepictureinpicture tabindex="-1" aria-hidden="true"${data}></video><span class="clipbar"><i></i></span>`;
}

// ---------- markup ----------
const ICON = {
  play: '<svg class="ico" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M1 0l11 6-11 6z"/></svg>',
  out: '<svg class="ico ico--out" viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M1.5 8.5l7-7M3 1.5h5.5V7"/></svg>',
};
const arrowKey = (deg) => `<kbd class="key"><svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M5 .5l4 5H6v4H4v-4H1z"${deg ? ` transform="rotate(${deg} 5 5)"` : ""}/></svg></kbd>`;
const wordmark = '<a href="/"><span class="vh">Studio.Kambli</span><span aria-hidden="true">Studio<i class="dot"></i>Kambli</span></a>';
// Credits (2.9). The class records the longest name, in characters: mono text is 0.62em a character, so the
// stylesheet can tell exactly when that name no longer fits beside the 11-character role column.
const longestName = (list) => Math.max(...list.flatMap((c) => c.names.map((x) => [...x].length)));
const credits = (list) => `<dl class="credits c${longestName(list)}">${list.map((c) => `<div><dt>${esc(c.role)}</dt><dd>${c.names.map((x) => `<span class="name">${esc(x)}</span>`).join(", ")}</dd></div>`).join("")}</dl>`;
const textLink = (l, id, owner) => `<a class="link" id="${id}" href="${esc(l.url)}">${esc(l.label)}<span class="vh">, ${esc(owner)}</span>${ICON.out}</a>`;
// The box: the art in a 4 px ink border. A mouse can click it; it adds no tab stop (spec 2.4).
const box = (g, pic) => `<a class="box" href="${esc(g.primary.url)}" tabindex="-1" aria-hidden="true">${pic}${g.watchOnly ? '<span class="sticker">Watch only</span>' : ""}${clipFor(g)}</a>`;
// Solid Play only for what plays in this tab; watch-only games get a ghost button with the out-arrow (2.5).
// Featured: "Play" plus the name (5.2), or "Watch the demo" / "Watch the trailer" for watch-only games.
function primary(g, id, big) {
  const cls = `btn${g.watchOnly ? " btn--ghost" : ""}${big ? " btn--big" : ""}`;
  const text = big
    ? (g.watchOnly ? `${esc(g.watch.share)}<span class="vh">: ${esc(g.title)}</span>` : esc(g.primary.name))
    : `${esc(g.primary.label)}<span class="vh">${g.watchOnly ? "," : ""} ${esc(g.title)}</span>`;
  return `<a class="${cls}" id="${id}" data-stop href="${esc(g.primary.url)}">${g.watchOnly ? text + ICON.out : ICON.play + text}</a>`;
}

// `home` prefixes the section links on pages that have no shelf of their own (the 404).
const header = (home = "") => `<header class="top"><h1 class="wm">${wordmark}</h1><p class="top__line">${esc(site.line)}</p><nav class="top__nav" aria-label="Sections"><a href="${home}#games"><span class="top__word">Games</span> <span class="top__n">${games.length}</span></a><a href="${home}#tools"><span class="top__word">Tools</span> <span class="top__n">${tools.length}</span></a><a href="${home}#experiments"><span class="top__word">Experiments</span> <span class="top__n">${experiments.length}</span></a></nav></header>`;

const footerHtml = `<footer class="foot"><div class="foot__main"><p class="wm">${wordmark}</p><p class="foot__note">${esc(site.note)}</p><a class="link" href="${esc(site.repo)}">Source for this page${ICON.out}</a></div><nav class="foot__links" aria-label="Angad Kambli elsewhere">${footer.map((f) => `<a href="${esc(f.url)}"><b>${esc(f.label)}</b><span>${esc(f.note)}</span></a>`).join("")}</nav></footer>`;

function featured(g, standIn) {
  const id = g.id;
  const back = g.back ? `<ul class="back">${g.back.map((b) => `<li><figure>${picture(b.art, { sizes: SIZES.back })}<figcaption><b>${esc(b.name)}</b>${esc(b.what)}</figcaption></figure></li>`).join("")}</ul>` : "";
  const links = g.links.map((l, i) => textLink(l, `f-${id}-${i + 1}`, g.title)).join("");
  const pic = picture(g.art.feat, { sizes: SIZES.feat, lazy: standIn, high: !standIn, phoneArt: g.art.shelf });
  // The name comes first, as its own grid item: the stylesheet puts it beside or over the art by width.
  return `<article class="feat__game${g.back ? " feat__game--back" : ""}" id="feat-${id}" data-game="${id}" aria-labelledby="ft-${id}"${standIn ? " hidden" : ""}>`
    + `<h2 class="feat__title" id="ft-${id}">${esc(g.title)}</h2>`
    + `<div class="feat__art">${box(g, pic)}</div>`
    + `<div class="feat__info"><p class="feat__pitch">${esc(g.pitch)}</p>${back}`
    + `<ul class="feat__tags"><li>${esc(g.players)}</li>${g.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>${credits(g.credits)}`
    + `<div class="feat__actions"><div class="feat__go">${primary(g, `f-${id}-0`, true)}<span class="feat__hint" aria-hidden="true"><span class="hint"><kbd class="key">Enter</kbd>or<kbd class="key">A</kbd></span></span></div>`
    + `${links ? `<span class="feat__links">${links}</span>` : ""}</div></div></article>`;
}

function entry(g, n, lead) {
  const id = g.id;
  const links = g.links.map((l, i) => textLink(l, `e-${id}-${i + 1}`, g.title)).join("");
  const players = g.watchOnly ? `${g.players}, watch only` : g.players;
  return `<li class="entry${lead ? " is-feat is-open" : ""}" id="game-${id}" data-game="${id}" data-in="${g.in.join(" ")}" data-n="${n}">`
    + `<div class="band band--${id}"><button class="band__open" type="button" id="b-${id}" data-stop aria-expanded="${lead}" aria-controls="body-${id}">`
    + `<span class="band__slice">${picture(g.slice, { sizes: SIZES.slice, cls: g.art.pixel ? "px" : "" })}</span><span class="band__name">${esc(g.title)}</span>`
    + `<span class="band__chip" aria-hidden="true">${esc(g.chipText)}</span><span class="vh">, ${esc(players)}</span></button>`
    + `<a class="band__go" id="g-${id}" href="${esc(g.primary.url)}">${g.watchOnly ? ICON.out : ICON.play}<span class="vh">${esc(g.primary.name)}</span></a></div>`
    + `<div class="entry__body" id="body-${id}"><div class="stand">${box(g, picture(g.art.shelf, { sizes: SIZES.shelf }))}</div>`
    + `<div class="label"><div class="label__head"><h3 class="label__title">${esc(g.title)}</h3><span class="label__players">${esc(g.players)}</span></div>`
    + `<p>${esc(g.blurb)}</p><p class="label__tags">${g.tags.map(esc).join(" / ")}</p>${credits(g.credits)}`
    + `<div class="label__actions">${primary(g, `e-${id}-0`, false)}${links ? `<div class="label__links">${links}</div>` : ""}</div></div></div></li>`;
}

// The whole tile leads to the tool's page: "What is it?" covers it, and the button that opens the tool lies on top.
function toolTile(t) {
  return `<article class="tool" id="tool-${t.id}" aria-labelledby="tt-${t.id}"><div class="box">${picture(t.art.feat, { sizes: SIZES.tool })}${clipFor(t)}</div>`
    + `<div class="tool__text"><h3 id="tt-${t.id}">${esc(t.title)}</h3><p class="tool__pitch">${esc(t.pitch)}</p>${credits(t.credits)}`
    + `<div class="tool__actions"><a class="btn tool__open" id="t-${t.id}-0" data-stop href="${esc(t.url)}">Open ${esc(t.title)}</a><a class="btn btn--ghost tool__more" id="t-${t.id}-1" href="${pagePath(t)}">What is it?<span class="vh"> About ${esc(t.title)}</span></a></div></div></article>`;
}

function file(e) {
  const main = e.open ? { label: "Open", url: e.open } : e.source;
  const more = e.open && e.source ? e.source : null;
  return `<li class="file" id="file-${e.id}"><div class="file__art"><a href="${esc(main.url)}" tabindex="-1" aria-hidden="true">${picture(e.art, { sizes: SIZES.file })}</a></div>`
    + `<div class="file__text"><h3 class="file__name">${esc(e.name)}</h3><p class="file__path">${esc(e.kind)} / ${esc(e.path)}</p><p>${esc(e.what)}</p>${credits(e.credits)}`
    + `<div class="file__actions"><a class="btn btn--ghost btn--small" id="x-${e.id}-0" data-stop href="${esc(main.url)}">${esc(main.label)}<span class="vh">, ${esc(e.name)}</span>${ICON.out}</a>${more ? textLink(more, `x-${e.id}-1`, e.name) : ""}</div></div></li>`;
}

const count = (f) => (f === "all" ? games.length : games.filter((g) => g.in.includes(f)).length);
const legend = `<div class="legend needs-js" aria-hidden="true"><span class="legend__set for-keys"><span>${arrowKey(270)}${arrowKey(0)}${arrowKey(180)}${arrowKey(90)}Move</span><span><kbd class="key">Enter</kbd>Play</span></span>`
  + `<span class="legend__set for-pad"><span><kbd class="key">D-pad</kbd>Move</span><span><kbd class="key">A</kbd>Play</span><span><kbd class="key">LB</kbd><kbd class="key">RB</kbd>Filter</span></span></div>`;
const filterGroup = `<div class="filters needs-js" role="group" aria-label="Filter games">${filters.map((f) => `<button class="seg" type="button" data-filter="${f.id}" aria-pressed="${f.id === "all"}">${f.short === f.label ? esc(f.label) : `<span class="seg__long">${esc(f.label)}</span><span class="seg__short">${esc(f.short)}</span>`} <span class="seg__n">${count(f.id)}</span></button>`).join("")}</div>`;

// One page: `lead` is the game in the featured slot (and open first in the phone stack).
function mainFor(lead) {
  // If a filter excludes the lead game, the first matching game in catalogue order takes the slot (2.2).
  const standIns = [];
  for (const f of filters) {
    if (f.id === "all" || lead.in.includes(f.id)) continue;
    const s = games.find((g) => g.in.includes(f.id));
    if (s && s !== lead && !standIns.includes(s)) standIns.push(s);
  }
  const order = [lead, ...games.filter((g) => g !== lead)];
  return `<section class="feat" aria-label="Featured game">${[lead, ...standIns].map((g, i) => featured(g, i > 0)).join("")}</section>\n`
    + `<section class="shelf" id="games" aria-labelledby="games-title"><div class="shelf__head"><h2 id="games-title">Games</h2>${filterGroup}${legend}</div>`
    + `<p class="vh needs-js">Arrow keys move between games and Enter plays the one in focus. With a gamepad, the D-pad moves, A plays, B goes back to the featured game, and LB and RB change the filter.</p>`
    + `<p class="vh" id="status" role="status"></p>\n<ul class="shelf__grid">\n${order.map((g) => entry(g, games.indexOf(g), g === lead)).join("\n")}\n</ul></section>\n`
    + `<section class="tools" id="tools" aria-labelledby="tools-title"><h2 id="tools-title">Tools</h2>${tools.map(toolTile).join("\n")}</section>\n`
    + `<section class="folder" id="experiments" aria-labelledby="exp-title"><div class="folder__tab"><h2 id="exp-title">Experiments</h2><span class="folder__count">${experiments.length} files</span></div>`
    + `<ul class="folder__body">${experiments.map(file).join("\n")}</ul></section>`;
}

// ---------- assets ----------
const fontUrl = {
  display: emit("fonts", "dela-gothic-one.woff2", readFileSync(join(PUB, "fonts", "dela-gothic-one.woff2"))),
  mono: emit("fonts", "martian-mono.woff2", readFileSync(join(PUB, "fonts", "martian-mono.woff2"))),
};
// the fonts' licence texts ship beside the site at /licences/, outside the immutable /fonts/ folder
mkdirSync(join(OUT, "licences"), { recursive: true });
for (const f of readdirSync(join(PUB, "fonts"))) if (f.endsWith(".txt")) copyFileSync(join(PUB, "fonts", f), join(OUT, "licences", f));

const minCss = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{};,>])\s*/g, "$1").replace(/:\s+/g, ":").replace(/;}/g, "}").trim();
let css = readFileSync(join(SRC, "site.css"), "utf8")
  .replace("/fonts/dela-gothic-one.woff2", fontUrl.display)
  .replace("/fonts/martian-mono.woff2", fontUrl.mono);
// Per-game colours for the phone stack, from the data: the only colours in the CSS outside the seven tokens.
css += `\n${games.map((g) => `.band--${g.id} { --band: ${g.band}; --on-band: ${g.onBand}; }`).join("\n")}\n`;
// Credits: the roles go above the names once the role column (11 characters), the 10 px gap (about 0.87em)
// and the list's longest name no longer fit side by side.
const nameLengths = [...new Set([...games, ...tools, ...experiments].map((x) => longestName(x.credits)))].sort((a, b) => a - b);
css += nameLengths.map((n) => `@container (max-width: ${((11 + n) * 0.62 + 0.87).toFixed(2)}em) { .c${n} > div { grid-template-columns: minmax(0, 1fr); } }`).join("\n");
css = minCss(css);
const cssUrl = emit("assets", "site.css", Buffer.from(css));
const nojs = minCss(readFileSync(join(SRC, "nojs.css"), "utf8"));
const nojsUrl = emit("assets", "nojs.css", Buffer.from(nojs));
// Comment lines and indentation go; line breaks stay, so automatic semicolons are untouched.
const minJs = (text) => text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).join("\n");
const js = minJs(readFileSync(join(SRC, "site.js"), "utf8"));
const jsUrl = emit("assets", "site.js", Buffer.from(js));

// ProcSDF's page has a typeface, a stylesheet and a script of its own, so that the other pages stay as light as they are.
const serif = ["cmu-serif", "cmu-serif-bold", "cmu-serif-italic"].map((f) => [`/fonts/${f}.woff2`, emit("fonts", `${f}.woff2`, readFileSync(join(PUB, "fonts", `${f}.woff2`)))]);
const paperCss = minCss(serif.reduce((text, [from, to]) => text.replace(from, to), readFileSync(join(SRC, "procsdf.css"), "utf8")));
const paperJs = minJs(readFileSync(join(SRC, "procsdf.js"), "utf8"));
const paperExtra = `\n<link rel="preload" href="${serif[0][1]}" as="font" type="font/woff2" crossorigin>\n<link rel="stylesheet" href="${emit("assets", "procsdf.css", Buffer.from(paperCss))}">\n<script src="${emit("assets", "procsdf.js", Buffer.from(paperJs))}" defer></script>`;

for (const f of ["favicon.ico", "favicon.svg", "apple-touch-icon.png"]) {
  if (!existsSync(join(PUB, f))) fail(`public/${f} is missing: run node tools/render.mjs`);
  copyFileSync(join(PUB, f), join(OUT, f));
}
const og = (name) => {
  const p = join(PUB, "og", `${name}.png`);
  if (!existsSync(p)) fail(`public/og/${name}.png is missing: run node tools/render.mjs`);
  return site.origin + emit("og", `${name}.png`, readFileSync(p));
};

// ---------- pages ----------
const template = readFileSync(join(SRC, "template.html"), "utf8");
const page = ({ title, meta, main, home, top = header(home), bottom = footerHtml, color = "#D6D5CF", extra = "", skip = "Skip to games" }) => template.replace(/\{\{(\w+)\}\}/g, (_, k) => {
  const v = { title: esc(title), meta, main, extra, skip, color, header: top, footer: bottom, css: cssUrl, nojs: nojsUrl, js: jsUrl, fontDisplay: fontUrl.display, fontMono: fontUrl.mono }[k];
  if (v === undefined) fail(`template.html has an unknown slot {{${k}}}`);
  return v;
});
const metaTags = ({ description, url, ogTitle, image, imageAlt }) => [
  `<meta name="description" content="${esc(description)}">`,
  `<link rel="canonical" href="${url}">`,
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="Studio.Kambli">',
  `<meta property="og:title" content="${esc(ogTitle)}">`,
  `<meta property="og:description" content="${esc(description)}">`,
  `<meta property="og:url" content="${url}">`,
  `<meta property="og:image" content="${image}">`,
  '<meta property="og:image:type" content="image/png">',
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  `<meta property="og:image:alt" content="${esc(imageAlt)}">`,
  '<meta name="twitter:card" content="summary_large_image">',
].join("\n");

const pages = [];
const summary = `${games.length} games, ${tools.length} ${tools.length === 1 ? "tool" : "tools"} and ${experiments.length} experiments by Angad Kambli and friends.`;
pages.push({
  path: "/",
  html: page({
    title: "Studio.Kambli: games, tools and experiments by Angad Kambli and friends",
    meta: metaTags({ description: site.line, url: `${site.origin}/`, ogTitle: "Studio.Kambli", image: og("studio"), imageAlt: `Studio.Kambli: ${summary}` }),
    main: mainFor(games[0]),
  }),
  lead: games[0],
});
for (const g of games) {
  pages.push({
    path: pagePath(g),
    html: page({
      title: `${g.title} – Studio.Kambli`,
      meta: metaTags({ description: g.pitch, url: site.origin + pagePath(g), ogTitle: g.title, image: og(g.shareImage), imageAlt: `${g.title}: ${g.shareLine}` }),
      main: mainFor(g),
    }),
    lead: g,
  });
}
const paper = tools.find((t) => t.id === "procsdf");
pages.push({
  path: pagePath(paper),
  html: page({
    title: procsdf.meta.title,
    meta: metaTags({ description: procsdf.meta.description, url: site.origin + pagePath(paper), ogTitle: procsdf.meta.shareTitle, image: og(paper.id), imageAlt: procsdf.meta.imageAlt }),
    main: procsdf.main({ esc, picture, clip: clipData(paper) }),
    top: procsdf.header,
    bottom: procsdf.footer,
    color: "#FAFAF6",
    skip: "Skip to the text",
    extra: paperExtra,
  }),
  listed: true,
});
pages.push({
  path: "/404.html",
  html: page({
    title: "Not found – Studio.Kambli",
    meta: '<meta name="robots" content="noindex">',
    home: "/",
    main: '<section class="lost" aria-labelledby="lost-title"><h2 id="lost-title">Nothing on this shelf</h2><p>This address does not lead to a game. Every game, tool and experiment is on the front page.</p><a class="btn btn--ghost" href="/">See every game</a></section>',
  }),
});
for (const p of pages) write(p.path.endsWith(".html") ? p.path.slice(1) : `${p.path.slice(1)}index.html`, p.html);

// ---------- hosting files ----------
// The analytics beacon is added by Cloudflare at the edge (Web Analytics), not by this build: the policy
// allows its script and its endpoint and nothing else from another origin.
const csp = [
  "default-src 'none'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "media-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  // "Try it here" on /procsdf/ shows the app inside the page
  `frame-src ${paper.url}`,
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");
const immutable = "  Cache-Control: public, max-age=31536000, immutable";
write("_headers", [
  "/*",
  `  Content-Security-Policy: ${csp}`,
  "  X-Content-Type-Options: nosniff",
  "  Referrer-Policy: strict-origin-when-cross-origin",
  "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
  ...["assets", "art", "fonts", "og", "clips"].flatMap((d) => [`/${d}/*`, immutable]),
  "",
].join("\n"));
write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => p.lead || p.listed).map((p) => `<url><loc>${site.origin}${p.path}</loc></url>`).join("\n")}\n</urlset>\n`);

// ---------- budgets (spec 4.3) ----------
const gz = (s) => gzipSync(s, { level: 9 }).length;
const fmt = (n) => `${(n / KB).toFixed(1)} KB`;
const rows = [];
const check = (what, size, max, hard) => {
  const ok = size <= max;
  rows.push(`  ${ok ? "ok  " : hard ? "FAIL" : "over"}  ${what.padEnd(46)} ${fmt(size).padStart(9)}  (budget ${fmt(max)})`);
  if (!ok && hard) problems.push(`${what} is ${fmt(size)}, over its ${fmt(max)} budget`);
};
const biggest = pages.reduce((a, p) => (gz(p.html) > gz(a.html) ? p : a));
check(`HTML, gzipped (largest: ${biggest.path})`, gz(biggest.html), 30 * KB, true);
check("CSS, gzipped", gz(css), 12 * KB, true);
check("JavaScript, gzipped", gz(js), 8 * KB, true);
check("Only /procsdf/: its CSS and JavaScript, gzipped", gz(paperCss) + gz(paperJs), 4 * KB, true);
check("Only /procsdf/: three WOFF2 files", serif.reduce((n, [f]) => n + readFileSync(join(PUB, f)).length, 0), 84 * KB, true);
check("Fonts, two WOFF2 files", ["dela-gothic-one.woff2", "martian-mono.woff2"].reduce((n, f) => n + readFileSync(join(PUB, "fonts", f)).length, 0), 60 * KB, true);
for (const g of games) {
  const f = pick1x(g.art.feat, 791);
  check(`Featured art at 1x, ${g.id} (${f.w} px)`, f.bytes, 90 * KB, false);
}
for (const g of games) {
  const s = pick1x(g.art.shelf, 424);
  check(`Shelf art at 1x, ${g.id} (${s.w} px)`, s.bytes, 45 * KB, false);
}
console.log(`Studio.Kambli: ${pages.length} pages, ${emitted.size} hashed files in dist/\n${rows.join("\n")}`);
for (const w of warnings) console.warn(`  note  ${w}`);
if (problems.length) fail(problems.join("\n  "));
