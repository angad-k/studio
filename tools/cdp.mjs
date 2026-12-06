// Minimal headless-Chrome driver over the DevTools protocol. No dependencies; Node 22+ (global WebSocket).
// Used by tools/render.mjs for the share images and icons. Not part of the site build: Cloudflare never runs it.
// Set CHROME_PATH if Chrome is not in its default Windows location.
//
//   const b = await launch({ width: 1440, height: 900 });
//   await b.goto("http://127.0.0.1:8080/");
//   const v = await b.eval("document.title");
//   await b.shot("out.png");
//   await b.close();
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width = 1440, height = 900, dpr = 1, mobile = false, args = [] } = {}) {
  const port = 9600 + Math.floor(Math.random() * 300);
  const profile = mkdtempSync(join(tmpdir(), "studio-cdp-"));
  const proc = spawn(CHROME, [
    "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`, "--no-first-run", "--no-default-browser-check",
    "--hide-scrollbars", "--allow-file-access-from-files", "--autoplay-policy=no-user-gesture-required",
    "--disable-background-networking", "--disable-component-update", "--disable-sync",
    "--disable-features=OptimizationHints,MediaRouter,Translate", ...args, "about:blank",
  ], { stdio: "ignore" });

  let targets;
  for (let i = 0; i < 200 && !targets; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); if (r.ok) targets = await r.json(); } catch {}
    if (!targets) await sleep(100);
  }
  if (!targets) { proc.kill(); throw new Error("DevTools endpoint did not come up"); }
  const page = targets.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(`${p.method}: ${JSON.stringify(m.error)}`)) : p.resolve(m.result);
    } else if (m.method) {
      for (const fn of listeners.get(m.method) ?? []) fn(m.params);
    }
  };
  const send = (method, params = {}) => {
    const id = nextId++;
    ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject, method }));
  };
  const on = (method, fn) => { if (!listeners.has(method)) listeners.set(method, []); listeners.get(method).push(fn); };
  const once = (method, timeout = 30000) => new Promise((resolve) => {
    const fn = (p) => { const l = listeners.get(method); l.splice(l.indexOf(fn), 1); resolve(p); };
    on(method, fn); setTimeout(() => resolve(null), timeout);
  });

  await send("Page.enable");
  await send("Runtime.enable");
  const b = {
    send, on, once, proc,
    async viewport(w, h, d = dpr, m = mobile) {
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: d, mobile: m });
      await send("Emulation.setTouchEmulationEnabled", m ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
    },
    async media(features) { await send("Emulation.setEmulatedMedia", { features }); },
    async eval(expression) {
      const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    async goto(url, { settle = 300 } = {}) {
      const loaded = once("Page.loadEventFired", 30000);
      await send("Page.navigate", { url });
      await loaded;
      await b.eval(`(async () => {
        try { await document.fonts.ready; } catch {}
        const imgs = [...document.images].filter((i) => !i.complete && i.loading !== "lazy");
        await Promise.race([Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))), new Promise((r) => setTimeout(r, 8000))]);
        return true; })()`);
      await sleep(settle);
    },
    async shot(path, { full = false, clip = null } = {}) {
      const params = { format: "png" };
      if (full) {
        const m = await send("Page.getLayoutMetrics");
        const s = m.cssContentSize ?? m.contentSize;
        params.clip = { x: 0, y: 0, width: Math.ceil(s.width), height: Math.ceil(s.height), scale: 1 };
        params.captureBeyondViewport = true;
      } else if (clip) { params.clip = { scale: 1, ...clip }; params.captureBeyondViewport = true; }
      const { data } = await send("Page.captureScreenshot", params);
      writeFileSync(path, Buffer.from(data, "base64"));
      return path;
    },
    async key(key, { code, keyCode, shift = false } = {}) {
      const map = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Tab: 9, Escape: 27, " ": 32, PageDown: 34, Home: 36, End: 35 };
      const kc = keyCode ?? map[key] ?? key.toUpperCase().charCodeAt(0);
      const base = { key, code: code ?? (key.startsWith("Arrow") || key.length > 1 ? key : `Key${key.toUpperCase()}`), windowsVirtualKeyCode: kc, nativeVirtualKeyCode: kc, modifiers: shift ? 8 : 0 };
      await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...base });
      if (key === "Enter") await send("Input.dispatchKeyEvent", { type: "char", text: "\r", ...base });
      if (key === " ") await send("Input.dispatchKeyEvent", { type: "char", text: " ", ...base });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
      await sleep(60);
    },
    async mouse(type, x, y, button = "none") {
      await send("Input.dispatchMouseEvent", { type, x, y, button, clickCount: type === "mouseMoved" ? 0 : 1 });
    },
    async tap(x, y) {
      await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await sleep(120);
    },
    async close() {
      try { ws.close(); } catch {}
      proc.kill();
      await sleep(400);
      try { rmSync(profile, { recursive: true, force: true }); } catch {}
    },
  };
  await b.viewport(width, height, dpr, mobile);
  return b;
}
