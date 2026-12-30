# Studio.Kambli

Games, tools and experiments by Angad Kambli and friends: https://studio.angadkambli.com

A static page. Every game opens on its own site; this repository holds only the hub.

## Build

Node 20 or later and no dependencies: there is no `package.json` and nothing to install.

    node build.mjs

This writes the site to `dist/`. The build checks the copy in `src/data.js` (lengths, link counts, credit roles) and stops on a problem. It also notes clips that are named but missing, and prints the size budgets.

Any static file server can show `dist/` locally. `dist/_headers` and the 404 handling only take effect on Cloudflare.

## Hosting

The site is a Cloudflare Worker named `studio` that only serves static assets. Workers Builds deploys it on every push to `main`:

| Setting | Value |
| --- | --- |
| Build command | `node build.mjs` |
| Deploy command | `npx wrangler deploy`, which reads `wrangler.jsonc` |
| Node | 22, from `.node-version` |

`wrangler.jsonc` sets up the Worker:
- It serves `dist/`, with no Worker script and no bindings.
- Unknown addresses get `404.html` with a 404 status.
- `/skybonk` redirects to `/skybonk/`.
- The site answers only at studio.angadkambli.com, with no workers.dev address and no preview URLs.
- The Worker's name must stay `studio`, or Workers Builds fails.

`dist/_headers` sets the Content-Security-Policy and the other security headers. It also gives a year of caching to the content-hashed folders.

Cloudflare Web Analytics: when it is turned on for the site, Cloudflare adds its beacon script to each page at the edge. The beacon is not in this repository, and the CSP allows exactly it: `script-src https://static.cloudflareinsights.com` and `connect-src https://cloudflareinsights.com`. Keep those two entries. The page itself loads nothing from any other origin.

## Content

Everything on the page comes from `src/data.js`: the games in shelf order, the tools, the experiments, the filters and the footer links. The build writes `/` and one page per game at `/<id>/`. Each game page has that game featured, and its own title, description and share image.

- **Tools.** Each has a wide tile between the games and the experiments. Its button opens the tool, and the rest of the tile leads to the tool's own page.
- **The ProcSDF page.** `/procsdf/` is set like the thesis report it comes from: all paper, with a small header and footer of its own instead of the studio's. Its text, scene links and references are in `src/procsdf.mjs`, with `src/procsdf.css` and `src/procsdf.js` only for that page. "Try it here" shows https://sdf.angadkambli.com in a frame, which the CSP allows with `frame-src`. ProcSDF allows it on its side too, for studio.angadkambli.com only, so the frame stays empty on other addresses such as `localhost`.
- **Art.** `art` names files in `public/art/` as `<name>-<width>.<ext>`. The build offers every width in `srcset`. Pixel art (`pixel: true`) stays lossless PNG.
- **Molotov Madness `live` flag.** With `live: true` the game shows Play. If https://molotovmadness.angadkambli.com stops serving the game, set it to `false`: the trailer becomes the main button, and the `offline` copy and share image are used. Both share images are already rendered.
- **Clips.** A clip is a short, silent gameplay loop: `public/clips/<name>.mp4` (H.264, faststart), plus `<name>.webm` if it is smaller. `clip: "<name>"` on a game turns it on. Six games and ProcSDF have one; Sentience has none yet.

  The build hashes the clip and warns above 600 KB. A clip plays only while a mouse rests on the box, or while keyboard or gamepad focus is on it, and only one at a time. It never plays on touch screens, with reduced motion or with data saver on. Without the file, the still image shows.

## Share images and icons

`public/og/*.png` (1200 x 630) and the favicons are rendered ahead of time and committed, so the deploy build needs no browser. After changing a game's art, title, player count or share line, run:

    node tools/render.mjs

This needs Node 22 or later and Chrome. Set `CHROME_PATH` if Chrome is not in its default Windows location. Each share image is kept under 300 KB.

## Licence

- **Code:** the MIT licence in `LICENSE` covers the code only.
- **Game material:** the game art, screenshots, gameplay clips and game names in `public/` belong to each game's makers. The MIT licence does not cover them.
- **Fonts:** Dela Gothic One and Martian Mono are self-hosted WOFF2 subsets under the SIL Open Font License 1.1. So is CMU Serif, the Computer Modern of the thesis report, which only `/procsdf/` loads. The licence texts are in `public/fonts/` and are served at `/licences/`.
