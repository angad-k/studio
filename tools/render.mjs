// Renders what the site build only copies:
//   public/og/<name>.png        share images, 1200 x 630, from src/share.html (spec 4.2)
//   public/favicon.ico          16 and 32 px, from public/favicon.svg
//   public/apple-touch-icon.png 180 px, from public/favicon.svg
// Run it after changing a game's art, title, players or share line, then commit the PNGs:
//   node tools/render.mjs
// Needs Node 22+ and Chrome (set CHROME_PATH if Chrome is not in its default Windows location).
// Games with a `live` flag get both images, so flipping the flag needs no new render.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { experiments, games, rawGames, resolveGame, shareBoxes, site, tools } from "../src/content.mjs";
import { launch } from "./cdp.mjs";
import { encodePNG } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUB = join(ROOT, "public");
const MAX = 300 * 1024;
const url = (p) => pathToFileURL(p).href;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The largest PNG or JPEG of a piece of art.
const largest = (name) => {
  const m = readdirSync(join(PUB, "art")).map((f) => /^(.+)-(\d+)\.(png|jpg)$/.exec(f)).filter((x) => x && x[1] === name).sort((a, b) => b[2] - a[2])[0];
  if (!m) throw new Error(`public/art has no ${name}-<width>.png or .jpg`);
  return url(join(PUB, "art", m[0]));
};

const wordmark = (twoLines) => `Studio<i class="dot"></i>${twoLines ? "<br>" : ""}Kambli`;
const gameCard = (g) => `<div class="g-box box"><img src="${largest(g.art.feat)}" alt=""></div>
<div class="g-side"><div class="wm">${wordmark(true)}</div></div>
<div class="board"></div>
<div class="g-label"><div class="g-head"><h1>${esc(g.title)}</h1><span class="g-players">${esc(g.players)}</span></div><p class="g-line">${esc(g.shareLine)}</p></div>
<div class="g-under"><b>${esc(g.shareVerb)}</b>${site.host}/${g.id}</div>`;
const studioCard = () => `<div class="s-wm wm">${wordmark(false)}</div>
<div class="s-row">${shareBoxes.map((id) => `<div class="box"><img src="${largest(games.find((g) => g.id === id).art.shelf)}" alt=""></div>`).join("")}</div>
<div class="board"></div>
<div class="s-under"><p>${games.length} games, ${tools.length} ${tools.length === 1 ? "tool" : "tools"} and ${experiments.length} experiments by Angad Kambli and friends.</p><b>${site.host}</b></div>`;

const cards = [["studio", studioCard()]];
for (const raw of rawGames) {
  const variants = "live" in raw ? [resolveGame({ ...raw, live: true }), resolveGame({ ...raw, live: false })] : [resolveGame(raw)];
  for (const g of variants) cards.push([g.shareImage, gameCard(g)]);
}

// a tool looks like a game that says what it is instead of how many can play
for (const t of tools) cards.push([t.id, gameCard({ ...t, players: t.kind, shareVerb: "Open it in your browser" })]);

// Pixels out of a PNG, through a canvas in the page: Node has no PNG decoder.
const PIXELS = `async (src, w, h) => {
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement("canvas"); c.width = w || img.naturalWidth; c.height = h || img.naturalHeight;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let s = ""; for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
  return { w: c.width, h: c.height, b64: btoa(s) };
}`;
// Spec 4.2: nothing but the board within 40 px of an edge. Checks every box and label, the line boxes of
// the text, and how far each line of text really runs sideways (a font's content area overshoots its line box).
const MARGINS = `(() => {
  const out = [];
  const test = (r, what, sideways) => {
    if (r.width && (r.left < 40 || r.right > 1160 || (!sideways && (r.top < 40 || r.bottom > 590)))) out.push(what + " " + [r.left, r.top, r.right, r.bottom].map(Math.round).join(","));
  };
  for (const el of document.querySelectorAll(".card .box, .g-label, .wm, .g-under, .s-under p, .s-under b")) test(el.getBoundingClientRect(), el.className || el.tagName);
  const walk = document.createTreeWalker(document.querySelector(".card"), NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) if (n.data.trim()) { const r = document.createRange(); r.selectNodeContents(n); test(r.getBoundingClientRect(), JSON.stringify(n.data.trim()), true); }
  return out;
})()`;
// The art inside the boxes, in device pixels: the only place the image may lose precision (below).
const ART = `[...document.querySelectorAll(".box img")].map((i) => { const r = i.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })`;
// Photographic art can push a lossless PNG past 300 KB. Then the art's pixels, and only those, are rounded
// to 2^bits steps, one bit at a time, until the file fits. The frame's colours stay exact.
function fit(rgba, w, h, rects) {
  let png = encodePNG(rgba, w, h);
  let bits = 0;
  while (png.length > MAX && bits < 4) {
    bits++;
    const step = 1 << bits;
    const out = Buffer.from(rgba);
    for (const [x0, y0, x1, y1] of rects) {
      for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) {
        for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
          const i = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) out[i + c] = Math.min(255, Math.round(out[i + c] / step) * step);
        }
      }
    }
    png = encodePNG(out, w, h);
  }
  return { png, bits };
}

const b = await launch({ width: 1200, height: 630 });
const tmp = mkdtempSync(join(tmpdir(), "studio-render-"));
let failed = false;
try {
  const tpl = readFileSync(join(ROOT, "src", "share.html"), "utf8")
    .replace("{{fontDisplay}}", url(join(PUB, "fonts", "dela-gothic-one.woff2")))
    .replace("{{fontMono}}", url(join(PUB, "fonts", "martian-mono.woff2")));
  mkdirSync(join(PUB, "og"), { recursive: true });
  for (const [name, card] of cards) {
    const page = join(tmp, `${name}.html`);
    writeFileSync(page, tpl.replace("{{card}}", card));
    await b.goto(url(page), { settle: 200 });
    const near = await b.eval(MARGINS);
    const art = await b.eval(ART);
    const shot = await b.send("Page.captureScreenshot", { format: "png" });
    const px = await b.eval(`(${PIXELS})("data:image/png;base64,${shot.data}")`);
    const { png, bits } = fit(Buffer.from(px.b64, "base64"), px.w, px.h, art);
    writeFileSync(join(PUB, "og", `${name}.png`), png);
    const over = png.length > MAX;
    if (over || near.length) failed = true;
    console.log(`${over ? "TOO BIG" : "ok"}  og/${name}.png  ${(png.length / 1024).toFixed(1)} KB${bits ? `  (art rounded to ${8 - bits}-bit channels to fit)` : ""}${near.length ? `\n   within 40 px of an edge: ${near.join("; ")}` : ""}`);
  }

  // icons from the SVG
  const svg = `data:image/svg+xml;base64,${readFileSync(join(PUB, "favicon.svg")).toString("base64")}`;
  await b.goto("about:blank", { settle: 0 });
  const icon = async (size) => {
    const px = await b.eval(`(${PIXELS})(${JSON.stringify(svg)}, ${size}, ${size})`);
    return encodePNG(Buffer.from(px.b64, "base64"), size, size);
  };
  const small = [[16, await icon(16)], [32, await icon(32)]];
  const head = Buffer.alloc(6 + 16 * small.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(small.length, 4);
  let offset = head.length;
  small.forEach(([size, buf], i) => {
    const o = 6 + 16 * i;
    head[o] = size; head[o + 1] = size;
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(buf.length, o + 8); head.writeUInt32LE(offset, o + 12);
    offset += buf.length;
  });
  writeFileSync(join(PUB, "favicon.ico"), Buffer.concat([head, ...small.map(([, buf]) => buf)]));
  writeFileSync(join(PUB, "apple-touch-icon.png"), await icon(180));
  console.log("ok  favicon.ico (16, 32), apple-touch-icon.png (180)");
} finally {
  await b.close();
  rmSync(tmp, { recursive: true, force: true });
}
if (failed) { console.error("\nSome share images break a rule above (300 KB, 40 px margin)."); process.exit(1); }
