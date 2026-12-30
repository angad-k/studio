// The landing page of ProcSDF at /procsdf/: set like the thesis report it comes from, a title, an abstract and
// numbered sections, figures and references. The whole page is paper, so it has a small header and footer of its own.
// build.mjs passes in its helpers for pictures and escaping.
import { footer as elsewhere, site, tools } from "./content.mjs";

const tool = tools.find((t) => t.id === "procsdf");
const APP = `${tool.url}/`;
const REPORT = "https://www.angadkambli.com/ProcSDF/";
const ARCHIVE = "https://sdf-archive.angadkambli.com/";
const SOURCE = "https://github.com/angad-k/ProcSDF";

// Share links made by the app: the whole scene is in the address. They keep opening in later versions.
const SCENES = [
  { art: "procsdf-taj-mahal", name: "Taj Mahal", what: "at sunset, with its reflection", link: "2x3kwa9c4nxzfkNmM0H4PI_eCJbeciAdZz4XkqNDA7y3sbZVV3zvG7W_APgzTSpFfEunCwOmn5L8MzTqJP0mJqkrl31wbCqRU1XIJpKT2JWNzdVFXp3iskenisKnm5ny0sQXcZ6U8_TtGBeSR03W9f1fpMkfxGN0Ik7gySQpFkA70aSxVFCgNmF10kz74r3nl7FpUZ-aG1e8vojDSonDq3WskbDtDauiMtFEJ5PMj1e3dpsUwP05rLsmOllH_JGphDjkyHUsJAA5ipSlz5YpRfdlf4Fo3OSculMW2z0Z--FzBNy4gBEEnfEy0BJTiEHaJUol25CHXxDI7RMxX6O57D5zt2RH9YcLtc1vG7fLpfA89cdzJeonPWG36u4f0M4aEvuaeowwKaRKA2xkysbN37QSN_bfU0eDhfoYpWOkDXGTe0VuJ4xeEYyxYa0lWF6WRIt6uu3JJGCowU74_75Ng4XyICRBORltTjpxbJJasjxJUV-ZfmgFz6VizLOrnDsLMATkBYk-5p5QXFnfdtBj6oXkfLXYyHW-ZvvnS7z2wNa04xUf24x2HQFxP7wbtw_WqI6gt-_UTGOaZ4iM" },
  { art: "procsdf-rubber-duck", name: "Rubber duck", what: "one body, melted together", link: "2b_ZBqoSVMUdJ0hsGGYqZ4bwy_y7xH_yS5spp9C6KFdTz_WmlvXkSW7w8Rbgaq9rgEZRU7z9DNpLa4BDvOd9dHJOd46zitp8gFt6t7yJrXb9FUWLghXKC2hWGrCOfkbLxaTVxTQUdx3Auhxnp1TCinuYlyTEKdOowMoYuYU3venT8QG2gPgTjLP6dQ4u1oCAQeCZ0XIve3cupahnDN2POuN9BdWowHHlAd0LsH3u1vKvJc7Ps_VeWtw" },
  { art: "procsdf-donut", name: "Donut", what: "with a bite taken out", link: "2WPZAcmSOTHKGyyR4ajB9VEIgo6glb3E_-tu_8YfA-kIzXQb6cmxOfbjN1cX-sRkyWLFpbq8BTCIIcbUsgIjS7wuDspKYE51u1bbriZqPG4il9bvfhqDv6wEV_pZnR5qZ_wCcN2ci056f3VFzk_Z9qRFVq7zF4in_lFQMC3pzCEvduWxNPHaGEKcE-RliOqsMr-39btvFsEEZhfUdCCMGsFZP2SvEIptTHFV3tE5W3VtqOQkQWgehSawxg9yU8IBiSAwB3sojIGefijBxW7J5XnyLHkvEX5QfdNKsImYH0b94Vo-YemajNSmu3G32JsC-poMQ8U0jfx29u7xupTXbvb2Zj1z9HWg1FX5DS6Wc8TToDp9HTzgrBMdDVMCiT8zKPdDpBOLBIW4mwBXCYP1ljs4czwNFCjvKLsgEbgTtn7N7HG41FYtPy0iPJzcbO_OPRC6zjdVyKn6Kn5qw_4i8Wkm2KD69YyGUCbLBOpQ-" },
  { art: "procsdf-logo", name: "Logo", what: "the room from the report\u2019s cover", link: "2baAdQh2ZUJy8AaJQlepPxIsnRbAFz3drGV8sw0pvVuDqFppIiuMmLdrVpisd6n5oxgQqpQfPvL0Hx0KOfXTQOdF4cevFAHmotPNZEGpZbSdRzuMPHDxuJefFDw_dPibFbZXfCchVzVchWfPtVkW1Bp1hBC58YrvtVKclOm7fDorNmCwmFlTymrdKITWw6vjE4Sk0dzJGsa5WzffqIoyKcQ" },
  { art: "procsdf-saturn", name: "Saturn", what: "a ball and a flat ring", link: "2RkfyBdu4ptXA9d-zrib6uKM89Jl65FrWwZ0HqIS32mbbtaDMM8mLijAJJDS5c49F6cU0BLuQzHzsnVZWdwG5HFsGovsLKi6qwnsWVFUrPJccPJtRuJoL9s9vjyFLlOGdBR39LA0sf1kLaDoH2wYBgz181aE" },
  { art: "procsdf-mandelbulb", name: "Mandelbulb", what: "a fractal, written as code", hasCode: true, link: "2L1VZqxAXVKRTMELLDCK7477Yibh2XQAnx24NY7immWXSTZi6oENn769gjid7M_PctC8GBxfsocBybzUBeTYnIjgRbCGtjXSl1jYEQfo437r2HWPYMtdzRt8nnpAYqSOebjmWmEdh-iFsAr1bobqW8NipbnRfxRIZWzbg7e8LZmH0qLDe376dr9ShBtcsrlybj4WrafOyZEppO5s6_td1ZyU2CpnPLaOOM0UshedFsO08gHJQki7dSAgMQ6fE4hUHBfFhUvbQ6NqYgsWwitT2s6vKxalozBFk9yicCc3NyIqN-GtluMc3mKpSa5ibddJEAJhcIPAfPY12xyiM1F8Owbg2F2GYSmWS6Kg3DXiEDo-9hHiVOG3-GYspZ0QFnZfO7VTrM5siR-jkietlbw" },
];

const REFERENCES = [
  { id: "report", text: "A. Kambli, A. Gupta and S. Bansode.", title: "ProcSDF: An Extensible Node-Based Raymarching Playground", more: "B.Tech thesis report.", url: REPORT },
  { id: "archive", text: "", title: "ProcSDF, the thesis version", more: "Archived, runs in the browser.", url: ARCHIVE },
  { id: "source", text: "", title: "Source code of ProcSDF", more: "MIT licence.", url: SOURCE },
  { id: "triangles", text: "", title: "From distances to triangles", more: "How the 3D model export works.", url: `${SOURCE}/blob/main/docs/sdf-to-triangles.md` },
  { id: "quilez", text: "I. Quilez.", title: "Distance functions", more: "Formulas for many shapes.", url: "https://iquilezles.org/articles/distfunctions/" },
];
const cite = (id) => {
  const n = REFERENCES.findIndex((r) => r.id === id) + 1;
  return `<a class="cite" href="#ref-${id}" aria-label="Reference ${n}">[${n}]</a>`;
};

// Figure 3: a ray that marches through a flat scene. Every step is as long as the distance to the nearest shape,
// so the circles are computed the way the app does it.
function marchFigure() {
  const ball = { x: 580, y: 100, r: 66 };
  const box = { x: 262, y: 244, w: 58, h: 38 };
  const distance = (x, y) => {
    const dx = Math.abs(x - box.x) - box.w, dy = Math.abs(y - box.y) - box.h;
    const toBox = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
    return Math.min(Math.hypot(x - ball.x, y - ball.y) - ball.r, toBox);
  };
  const eye = { x: 112, y: 146 };
  const length = Math.hypot(ball.x - eye.x, ball.y + 14 - eye.y);
  const dir = { x: (ball.x - eye.x) / length, y: (ball.y + 14 - eye.y) / length };
  const steps = [];
  for (let t = 0, i = 0; i < 40; i++) {
    const x = eye.x + dir.x * t, y = eye.y + dir.y * t, d = distance(x, y);
    steps.push({ x, y, d });
    if (d < 0.8) break;
    t += d;
  }
  const n = (v) => +v.toFixed(1);
  const end = steps[steps.length - 1];
  return {
    count: steps.length - 1,
    svg: `<svg class="march" viewBox="0 0 680 290" role="img" aria-label="A ray leaves the eye, passes a box and ends on a ball. Circles along the ray show how far each step can go.">`
      + `<g class="march__rings">${steps.slice(0, -1).map((p) => `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(p.d)}"/>`).join("")}</g>`
      + `<circle class="march__shape" cx="${ball.x}" cy="${ball.y}" r="${ball.r}"/>`
      + `<rect class="march__shape" x="${box.x - box.w}" y="${box.y - box.h}" width="${box.w * 2}" height="${box.h * 2}"/>`
      + `<path class="march__ray" d="M${eye.x} ${eye.y}L${n(end.x)} ${n(end.y)}"/>`
      + `<g class="march__dots">${steps.map((p) => `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="4"/>`).join("")}</g>`
      + `<text x="${eye.x}" y="${eye.y + 30}" text-anchor="middle">eye</text><text x="${ball.x}" y="${ball.y + 6}" text-anchor="middle">ball</text><text x="${box.x}" y="${box.y + 6}" text-anchor="middle">box</text></svg>`,
  };
}

export const meta = { title: "ProcSDF \u2013 Studio.Kambli", description: tool.pitch, shareTitle: "ProcSDF", imageAlt: `ProcSDF: ${tool.shareLine}` };

const ARROW = '<svg viewBox="0 0 16 10" aria-hidden="true" focusable="false"><path d="M15.5 5H1.5M5.5 1L1.5 5l4 4"/></svg>';
export const header = `<header class="paper-top"><a href="/">${ARROW}${site.name}</a></header>`;
export const footer = `<footer class="paper-foot"><nav aria-label="More"><a href="/">${site.name}</a>${elsewhere.map((f) => `<a href="${f.url}">${f.label}</a>`).join("")}<a href="${site.repo}">Source for this page</a></nav></footer>`;

export function main({ esc, picture, clip }) {
  const march = marchFigure();
  const link = (url, text, cls = "") => `<a${cls ? ` class="${cls}"` : ""} href="${esc(url)}">${text}</a>`;
  const caption = (n, text) => `<figcaption><b>Figure ${n}.</b> ${text}</figcaption>`;
  const step = (i, letter, text) => `<li>${picture(`procsdf-step-${i}`, { sizes: "(max-width: 720px) calc(100vw - 32px), 260px" })}<p>(${letter}) ${text}</p></li>`;
  const row = (what, how, use) => `<tr><th scope="row">${what}</th><td>${how}</td><td>${use}</td></tr>`;

  return `<article class="paper" aria-labelledby="paper-title">
<header class="paper__head"><h1 id="paper-title">ProcSDF: An Extensible <span class="name">Node-Based</span> Raymarching Playground</h1>
<p class="paper__authors">${tool.credits[0].names.map((x) => `<span class="name">${esc(x)}</span>`).join(", ")}</p>
<p class="paper__kind">A B.Tech thesis project that kept growing</p>
<p class="paper__go"><a class="btn" href="${APP}">Open ProcSDF</a><a class="btn btn--ghost" href="${REPORT}">Read the report</a></p>
<p class="paper__hint">Free, and nothing to install. Building needs a computer; phones can look around.</p></header>

<figure class="wide" id="hero"><div class="live"><div class="live__still">${picture("procsdf-feat", { sizes: "(max-width: 940px) 100vw, 876px", lazy: false, high: true })}<video muted loop playsinline preload="none" disablepictureinpicture tabindex="-1" aria-hidden="true"${clip}></video></div></div>
<p class="live__bar needs-js"><button type="button" id="hero-try" data-app="${APP}">Try it here</button><button type="button" id="hero-pause" hidden>Pause</button></p>
${caption(1, "Glass blobs that melt into each other. This loop was made with ProcSDF\u2019s own video export.")}</figure>

<section class="paper__abstract" aria-labelledby="p-abstract"><h2 id="p-abstract">Abstract</h2>
<p>ProcSDF is a 3D editor that runs in your browser. You connect shapes as nodes, let them melt into each other, choose what they are made of, and set any number in motion. There are no polygons involved: a scene is one formula that says how far away the nearest surface is, and your graphics card turns that formula into a picture while you work.</p></section>

<section aria-labelledby="p-use"><h2 id="p-use"><span>1</span>Using it</h2>
<p>Every scene is built in the same three steps, shown in Figure 2. Add a few shapes. Join them with a node such as <i>Union</i>, and raise its <i>Blend</i> until they flow together. Then click the small wave next to any number, and that number starts to swing, spin, bounce or drift in a perfect loop.</p>
<figure class="wide"><ul class="steps">${step(1, "a", "Three shapes")}${step(2, "b", "The same shapes, melted")}${step(3, "c", "A moment later, in motion")}</ul>
${caption(2, "From separate shapes to one that moves.")}</figure>
<p>The picture is on the left, the nodes are in the middle, and the settings of whatever you select are on the right (Figure 3). Shapes can also be moved, turned and resized by dragging them in the picture. <i>Surprise me</i> builds a random scene when you don\u2019t know where to start.</p>
<figure class="wide">${picture("procsdf-editor", { sizes: "(max-width: 940px) 100vw, 876px" })}
${caption(3, "The editor, with the node selected that melts the ball into the box.")}</figure></section>

<section aria-labelledby="p-how"><h2 id="p-how"><span>2</span>How it works</h2>
<p>A signed distance function takes a point in space and returns the distance to the nearest surface. It is negative inside the shape. For a ball with its centre at <i>c</i> and radius <i>r</i>, it fits on one line ${cite("quilez")}:</p>
<p class="formula"><span><i>d</i>(<i>p</i>) = |<i>p</i> \u2013 <i>c</i>| \u2013 <i>r</i></span><span>(1)</span></p>
<p>Shapes are combined by combining their distances. The smaller of two distances gives both shapes together, and the larger one gives only the part they share:</p>
<p class="formula"><span><span class="part"><i>d</i><sub>both</sub> = min(<i>d</i><sub>1</sub>, <i>d</i><sub>2</sub>),&ensp;</span> <i>d</i><sub>shared</sub> = max(<i>d</i><sub>1</sub>, <i>d</i><sub>2</sub>)</span><span>(2)</span></p>
<p>A minimum with a rounded corner is what makes shapes melt. ProcSDF writes the formula of your whole scene as a program for the graphics card, and does it again whenever you change a connection.</p>
<p>To draw a picture, it sends a ray through every pixel. The distance says how far the ray can go without hitting anything, so it takes a step of exactly that length and asks again. This is called raymarching. In Figure 4, the ray gets there in ${march.count} steps.</p>
<figure>${march.svg}
${caption(4, "One ray. Each circle is the distance to the nearest shape, and the next step ends on its edge.")}</figure></section>

<section aria-labelledby="p-scenes"><h2 id="p-scenes"><span>3</span>Scenes</h2>
<p>Each picture in Figure 5 opens that scene in ProcSDF, ready to be taken apart.</p>
<figure class="wide"><ul class="scenes">${SCENES.map((s) => `<li><a href="${APP}#s=${esc(s.link)}">${picture(s.art, { sizes: "(max-width: 520px) calc(100vw - 32px), (max-width: 940px) 47vw, 280px" })}<b>${esc(s.name)}</b></a><p>${esc(s.what)}</p></li>`).join("")}</ul>
${caption(5, "Six of the examples. The Mandelbulb brings its own code, so ProcSDF asks before it opens.")}</figure></section>

<section aria-labelledby="p-out"><h2 id="p-out"><span>4</span>Taking it with you</h2>
<p>Nothing is uploaded, and there are no accounts. What you make leaves the browser in one of these forms:</p>
<div class="paper__table"><table><caption><b>Table 1.</b> Ways to save a scene.</caption><thead><tr><th scope="col">What</th><th scope="col">Format</th><th scope="col">For</th></tr></thead><tbody>
${row("Link", "web address", "sending a scene to someone, who gets their own copy")}
${row("Video", "MP4", "loops without a visible seam")}
${row("3D model", "STL, GLB", "3D printing, Blender and games")}
${row("Picture", "PNG", "everything else")}
${row("Project", ".procsdf", "keeping it, however big it gets")}
</tbody></table></div>
<p>For 3D models, the formula has to become triangles after all. How that works, and why boxes keep their sharp edges, is written down separately ${cite("triangles")}.</p></section>

<section aria-labelledby="p-story"><h2 id="p-story"><span>5</span>Where it comes from</h2>
<p>ProcSDF began as the B.Tech thesis project of Angad Kambli, Ayush Gupta and Shubham Bansode: a desktop app that turns node graphs into shaders, so that people can try raymarching without writing code. The report explains its design and how the shaders are generated ${cite("report")}.</p>
<p>Angad has added a lot since then, including the version for the browser, light from a sun, motion, 3D text and the exports in Table 1. The thesis version has its own address, where it stays as it was ${cite("archive")}. The code of both is public ${cite("source")}.</p>
<p class="paper__go"><a class="btn" href="${APP}">Open ProcSDF</a><a class="btn btn--ghost" href="${ARCHIVE}">Open the thesis version</a></p></section>

<section class="refs" aria-labelledby="p-refs"><h2 id="p-refs">References</h2>
<ol>${REFERENCES.map((r) => `<li id="ref-${r.id}">${r.text ? `${esc(r.text)} ` : ""}${link(r.url, `<i>${esc(r.title)}</i>`)}. ${esc(r.more)}</li>`).join("")}</ol></section>
</article>`;
}
