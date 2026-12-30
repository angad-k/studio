// Studio.Kambli: a thin layer over a page that is complete without it (spec 3.6).
// Filters (3.4), the phone stack (2.6), arrow keys (3.2), the gamepad (3.3) and clips (3.1).
// The build strips comment lines and indentation, so keep every comment on its own line.
(() => {
  "use strict";
  const doc = document;
  const root = doc.documentElement;
  const $ = (s, c) => (c || doc).querySelector(s);
  const $$ = (s, c) => Array.from((c || doc).querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const hover = matchMedia("(hover: hover)");
  // a "box" is anything with one primary action: a band, a shelf entry, the featured game, a tool, a file
  const BOX = ".band, .entry__body, .feat__game, .tool, .file";

  // ---- input mode. A gamepad shows the ring even when script moved the focus.
  let input = "pointer";
  const setInput = (m) => {
    if (m !== input) { input = m; root.dataset.input = m; }
  };
  addEventListener("keydown", (e) => {
    if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) setInput("keyboard");
  }, true);
  addEventListener("pointerdown", () => setInput("pointer"), true);
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && (e.movementX || e.movementY)) setInput("pointer");
  }, { passive: true });

  // ---- stops: the featured Play, each entry's primary action, each band, each file's primary action
  const shown = (el) => !!el && el.getClientRects().length > 0;
  const stops = () => $$("[data-stop]").filter(shown);
  const first = () => stops()[0];
  const boxOf = (el) => el.closest(BOX) || el;
  // where a stop sits, for Up and Down: its box art if it has one (the featured art, not the whole slot)
  const rectOf = (el) => {
    const b = boxOf(el);
    return ($(".box", b) || b).getBoundingClientRect();
  };
  const stopOf = (el) => {
    const b = el && el.closest ? el.closest(BOX) : null;
    return b ? $("[data-stop]", b) : null;
  };
  const go = (el) => {
    if (!el) return;
    el.focus({ preventScroll: true, focusVisible: true });
    const box = boxOf(el);
    // the featured game opens the page: going back to it shows the header too, not a page cut off at the top
    if (box.matches(".feat__game")) scrollTo(0, 0);
    else box.scrollIntoView({ block: "nearest" });
  };
  // Left and Right walk document order. Up and Down take the next row and, in it, the box whose centre
  // is nearest. Going down into another section lands on its first stop (the last row to the first file).
  const move = (from, dir) => {
    const list = stops();
    const i = list.indexOf(from);
    if (i < 0) return go(list[0]);
    if (dir === "left") return go(list[i - 1]);
    if (dir === "right") return go(list[i + 1]);
    const r = rectOf(from);
    const cx = r.left + r.width / 2;
    const down = dir === "down";
    const cand = list.map((el) => ({ el, r: rectOf(el) }))
      .filter((o) => (down ? o.r.top > r.top + 1 : o.r.top < r.top - 1));
    if (!cand.length) return;
    const edge = down ? Math.min(...cand.map((o) => o.r.top)) : Math.max(...cand.map((o) => o.r.top));
    const row = cand.filter((o) => Math.abs(o.r.top - edge) < 2);
    if (down && row[0].el.closest("section") !== from.closest("section")) return go(row[0].el);
    const d = (o) => Math.abs(o.r.left + o.r.width / 2 - cx);
    row.sort((a, b) => d(a) - d(b));
    go(row[0].el);
  };

  // ---- arrow keys (3.2): a layer over normal Tab order. Escape hands the arrows back to scrolling.
  let arrowsScroll = false;
  const DIR = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
  doc.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = doc.activeElement;
    const idle = !a || a === doc.body || a === root;
    if (e.key === "Escape") {
      arrowsScroll = true;
      if (!idle && a.closest(BOX)) a.blur();
      return;
    }
    const dir = DIR[e.key];
    if (!dir) return;
    if (idle) {
      if (arrowsScroll) return;
      const s = first();
      if (!s) return;
      e.preventDefault();
      s.focus({ preventScroll: true, focusVisible: true });
      return;
    }
    // in the header, the filter or the footer the arrows keep their usual job
    const s = stopOf(a);
    if (!s) return;
    e.preventDefault();
    move(s, dir);
  });
  doc.addEventListener("focusin", (e) => {
    if (e.target.closest && e.target.closest(BOX)) arrowsScroll = false;
  });

  // ---- the phone stack (2.6): exactly one entry open. A band opens in place: its top edge stays put.
  const openEntry = (li, focus, keep) => {
    if (!li || li.classList.contains("is-open")) return;
    const band = $(".band", li);
    const before = band.getBoundingClientRect().top;
    for (const o of $$(".entry.is-open")) {
      o.classList.remove("is-open");
      $(".band__open", o).setAttribute("aria-expanded", "false");
    }
    li.classList.add("is-open");
    $(".band__open", li).setAttribute("aria-expanded", "true");
    const body = $(".entry__body", li);
    if (keep) scrollBy(0, body.getBoundingClientRect().top - before);
    if (focus) $("[data-stop]", body).focus({ preventScroll: true });
  };
  doc.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".band__open");
    if (b) openEntry(b.closest(".entry"), true, true);
  });

  // ---- filters (3.4). The featured slot keeps the page's game unless the filter excludes it;
  // then the first matching game in catalogue order takes it. Its block is already in the page.
  const segs = $$(".seg");
  const feats = $$(".feat__game");
  const entries = $$(".entry");
  const status = $("#status");
  const pageGame = feats.length ? feats[0].dataset.game : null;
  const inFilter = (li, f) => f === "all" || li.dataset.in.split(" ").includes(f);
  let current = "all";
  const apply = (f, announce) => {
    if (!segs.some((s) => s.dataset.filter === f)) f = "all";
    current = f;
    const match = entries.filter((li) => inFilter(li, f));
    const own = entries.find((li) => li.dataset.game === pageGame);
    const lead = own && match.includes(own) ? own : match.slice().sort((a, b) => a.dataset.n - b.dataset.n)[0];
    let feat = lead ? lead.dataset.game : pageGame;
    if (!feats.some((a) => a.dataset.game === feat)) feat = pageGame;
    for (const s of segs) s.setAttribute("aria-pressed", String(s.dataset.filter === f));
    for (const a of feats) a.hidden = a.dataset.game !== feat;
    for (const li of entries) {
      li.hidden = !match.includes(li);
      li.classList.toggle("is-feat", li.dataset.game === feat);
    }
    if (!entries.some((li) => !li.hidden && li.classList.contains("is-open"))) {
      openEntry(entries.find((li) => li.dataset.game === feat), false, false);
    }
    history.replaceState(history.state, "", location.pathname + (f === "all" ? "" : "?show=" + f) + location.hash);
    if (announce && status) status.textContent = match.length + (match.length === 1 ? " game shown" : " games shown");
    const a = doc.activeElement;
    if (a && a.closest && a.closest("[hidden]")) go(first());
  };
  for (const s of segs) s.addEventListener("click", () => apply(s.dataset.filter, true));
  const asked = new URLSearchParams(location.search).get("show");
  if (segs.length && asked) apply(asked, false);

  // ---- clips (3.1): only with a mouse-capable screen, no reduced motion and no data saver.
  // The still is always a complete state; a missing or failing clip changes nothing.
  const canClip = () => hover.matches && !reduce.matches && !(navigator.connection && navigator.connection.saveData);
  let playing = null;
  let hoverTimer = 0;
  const stopClip = (box) => {
    const v = $("video.clip", box);
    if (playing === box) playing = null;
    if (!v) return;
    v.pause();
    if (v.readyState) v.currentTime = 0;
    v.parentNode.classList.remove("is-playing");
    $(".clipbar i", box).style.transform = "";
  };
  const startClip = (box) => {
    const v = $("video.clip", box);
    if (!v || playing === box || !canClip()) return;
    if (playing) stopClip(playing);
    playing = box;
    if (!v.dataset.ready) {
      v.dataset.ready = "1";
      for (const [k, type] of [["webm", "video/webm"], ["mp4", "video/mp4"]]) {
        if (!v.dataset[k]) continue;
        const s = doc.createElement("source");
        s.src = v.dataset[k];
        s.type = type;
        v.append(s);
      }
      v.addEventListener("playing", () => {
        if (playing !== box) return;
        v.parentNode.classList.add("is-playing");
        const bar = $(".clipbar i", box);
        const step = () => {
          if (playing !== box) return;
          if (v.duration) bar.style.transform = "scaleX(" + v.currentTime / v.duration + ")";
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      v.load();
    }
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  };
  for (const v of $$("video.clip")) {
    const box = v.closest(".entry__body, .feat__game, .tool");
    box.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => startClip(box), 120);
    });
    box.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(hoverTimer);
      if (input === "pointer" || !box.contains(doc.activeElement)) stopClip(box);
    });
    box.addEventListener("focusin", () => {
      if (input !== "pointer") startClip(box);
    });
    box.addEventListener("focusout", (e) => {
      if (!box.contains(e.relatedTarget)) stopClip(box);
    });
  }
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden && playing) stopClip(playing);
  });

  // ---- gamepad (3.3): standard mapping only, polled only while a pad is connected and the tab is visible.
  // Directions repeat while held (350 ms, then every 140 ms); A, B, LB and RB act once per press.
  const pads = () => Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter((p) => p && p.connected && p.mapping === "standard");
  const PRESS = { 0: "a", 1: "b", 4: "lb", 5: "rb" };
  const MOVES = ["up", "down", "left", "right"];
  const held = new Map();
  let raf = 0;
  const pad = (k) => {
    setInput("gamepad");
    const a = doc.activeElement;
    if (k === "lb" || k === "rb") {
      const next = segs[segs.findIndex((s) => s.dataset.filter === current) + (k === "rb" ? 1 : -1)];
      if (next) apply(next.dataset.filter, true);
      return;
    }
    if (k === "b") return go(first());
    if (k === "a") {
      if (a && a !== doc.body && a.matches("a[href], button")) return a.click();
      return go(first());
    }
    const s = stopOf(a);
    if (!s) return go(first());
    move(s, k);
  };
  const poll = (t) => {
    raf = 0;
    const list = pads();
    if (!list.length) return held.clear();
    const now = t || performance.now();
    const on = new Set();
    for (const p of list) {
      const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
      const x = p.axes[0] || 0;
      const y = p.axes[1] || 0;
      if (b(12) || y < -0.5) on.add("up");
      if (b(13) || y > 0.5) on.add("down");
      if (b(14) || x < -0.5) on.add("left");
      if (b(15) || x > 0.5) on.add("right");
      for (const i in PRESS) if (b(+i)) on.add(PRESS[i]);
    }
    for (const k of [...held.keys()]) if (!on.has(k)) held.delete(k);
    for (const k of on) {
      const repeats = MOVES.includes(k);
      if (!held.has(k)) {
        held.set(k, repeats ? now + 350 : Infinity);
        pad(k);
      } else if (repeats && now >= held.get(k)) {
        held.set(k, now + 140);
        pad(k);
      }
    }
    if (!doc.hidden) raf = requestAnimationFrame(poll);
  };
  const listen = () => {
    if (!raf && !doc.hidden) raf = requestAnimationFrame(poll);
  };
  addEventListener("gamepadconnected", listen);
  doc.addEventListener("visibilitychange", () => {
    if (!doc.hidden && pads().length) listen();
  });
  if (pads().length) listen();

  // ---- coming back from a game (3.2): if it was launched by keyboard or gamepad, focus returns to it
  const KEY = "studio.return";
  doc.addEventListener("click", (e) => {
    const l = e.target.closest && e.target.closest("a[href][id]");
    if (!l) return;
    try {
      if (input === "keyboard" || input === "gamepad") sessionStorage.setItem(KEY, JSON.stringify({ id: l.id, path: location.pathname, input }));
      else sessionStorage.removeItem(KEY);
    } catch (_) {}
  });
  addEventListener("pageshow", () => {
    let r = null;
    try {
      r = JSON.parse(sessionStorage.getItem(KEY));
      sessionStorage.removeItem(KEY);
    } catch (_) {}
    if (!r || r.path !== location.pathname) return;
    const el = doc.getElementById(r.id);
    if (!el) return;
    if (!shown(el)) openEntry(el.closest(".entry"), false, false);
    if (!shown(el)) return;
    setInput(r.input);
    go(el);
  });
})();
