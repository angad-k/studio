// Loads src/data.js and derives what every page and share image needs, so build.mjs and
// tools/render.mjs read the content the same way.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const data = require("./data.js");

// A game is watch-only when it has no `url` to play in this tab: Sentience always, Molotov Madness
// while `live` is false (it then takes its `offline` copy and its trailer becomes the primary action).
export function resolveGame(g) {
  const off = g.offline && g.live === false;
  const r = off
    ? { ...g, ...g.offline, url: null, links: g.links.filter((l) => l.url !== g.offline.watch.url) }
    : { ...g };
  r.watchOnly = !r.url;
  r.primary = r.watchOnly
    ? { label: r.watch.label, url: r.watch.url, name: r.watch.name }
    : { label: "Play", url: r.url, name: `Play ${r.title}` };
  r.shareVerb = r.watchOnly ? r.watch.share : "Play in your browser";
  r.shareImage = off ? `${g.id}-offline` : g.id;
  r.chipText = r.watchOnly ? "Watch" : r.chip;
  return r;
}

export const { site, filters, tools, experiments, footer, shareBoxes } = data;
export const rawGames = data.games;
export const games = data.games.map(resolveGame);
export const pagePath = (g) => `/${g.id}/`;

// Content rules from spec 5, checked on every build. Returns a list of problems.
export function lint() {
  const out = [];
  const roleOrder = ["Developer", "Developers", "Design", "Playtesting", "Made by"];
  const check = (who, credits) => {
    let last = -1;
    for (const c of credits) {
      const i = roleOrder.indexOf(c.role);
      if (i < 0) out.push(`${who}: unknown role "${c.role}"`);
      if (i < last) out.push(`${who}: roles out of order`);
      if (!c.names.length) out.push(`${who}: empty role "${c.role}"`);
      if ((c.role === "Developer") !== (c.names.length === 1) && c.role.startsWith("Developer")) out.push(`${who}: "${c.role}" for ${c.names.length} name(s)`);
      last = i;
    }
  };
  for (const raw of data.games) {
    for (const g of [resolveGame(raw), ...(raw.offline ? [resolveGame({ ...raw, live: true })] : [])]) {
      if (g.pitch.length > 160) out.push(`${g.id}: pitch is ${g.pitch.length} characters (160 max)`);
      if (g.blurb.length > 110) out.push(`${g.id}: blurb is ${g.blurb.length} characters (110 max)`);
      if (g.links.length > 3) out.push(`${g.id}: ${g.links.length} links (3 max)`);
    }
    if (raw.shareLine.length > 48) out.push(`${raw.id}: shareLine is ${raw.shareLine.length} characters (48 max)`);
    if (raw.tags.length > 3) out.push(`${raw.id}: ${raw.tags.length} tags (3 max)`);
    if (/!/.test(raw.blurb.replace(raw.title, ""))) out.push(`${raw.id}: exclamation mark in the blurb`);
    check(raw.id, raw.credits);
  }
  for (const t of data.tools) {
    if (t.pitch.length > 160) out.push(`${t.id}: pitch is ${t.pitch.length} characters (160 max)`);
    if (t.shareLine.length > 48) out.push(`${t.id}: shareLine is ${t.shareLine.length} characters (48 max)`);
    check(t.id, t.credits);
  }
  for (const e of data.experiments) check(e.id, e.credits);
  return out;
}
