// Uses an isolated, signed-out Edge profile through the DevTools protocol.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, relative } from "node:path";
import assert from "node:assert/strict";

const base = new URL(process.argv[2] || "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname));
const output = resolve(process.argv[3] || "artifacts/site-audit/browser");
await mkdir(output, { recursive: true });
const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
assert.ok(edge, "Microsoft Edge is required for this Windows browser audit");
const profile = await mkdtemp(join(tmpdir(), "aabru-browser-audit-"));
const port = 9237;
const child = spawn(edge, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-background-networking", `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
const delay = ms => new Promise(done => setTimeout(done, ms));
let socket;
const report = { base: base.origin, timestamp: new Date().toISOString(), pages: [] };
try {
  let target;
  for (let i = 0; i < 60; i++) {
    try { const response = await fetch(`http://127.0.0.1:${port}/json/list`); target = (await response.json()).find(item => item.type === "page"); if (target) break; } catch {}
    await delay(200);
  }
  assert.ok(target, "Edge DevTools did not start");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, reject) => { socket.addEventListener("open", done, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let id = 0; const pending = new Map(); let errors = [];
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id); if (!task) return;
      pending.delete(message.id); clearTimeout(task.timer);
      if (message.error) task.reject(new Error(message.error.message)); else task.resolve(message.result);
    }
    if (message.method === "Runtime.exceptionThrown") {
      const detail = message.params.exceptionDetails;
      errors.push(detail.exception?.description || detail.text);
    }
  });
  function command(method, params = {}) {
    const key = ++id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(key); reject(new Error(`DevTools timed out: ${method}`)); }, 60000);
      pending.set(key, { resolve, reject, timer }); socket.send(JSON.stringify({ id: key, method, params }));
    });
  }
  const evaluate = async expression => (await command("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
  await command("Page.enable"); await command("Runtime.enable");
  await command("Page.addScriptToEvaluateOnNewDocument", { source: `window.__audit={lcp:0,cls:0};new PerformanceObserver(l=>{for(const e of l.getEntries())window.__audit.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__audit.cls+=e.value}).observe({type:'layout-shift',buffered:true});` });
  const summary = await (await fetch(new URL("/api/products?view=storefront&fields=summary", base))).json();
  for (const [name, path, width] of [
    ["home-desktop", "/", 1365], ["home-mobile", "/", 390],
    ["products-mobile", "/ecommerce/products", 390],
    ["product-detail-mobile", `/ecommerce/products/${summary[0].id}`, 390],
    ["checkout-mobile", "/ecommerce/checkout", 390], ["signin-desktop", "/signin", 1365],
  ]) {
    if (process.argv[4] && name !== process.argv[4]) continue;
    errors = [];
    await command("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });
    await command("Page.navigate", { url: new URL(path, base).href });
    for (let i = 0; i < 120; i++) {
      if (await evaluate("!!document.querySelector('h1') && document.body.innerText.length > 30") === true) break;
      await delay(300);
    }
    await delay(2500);
    const metrics = await evaluate(`(() => {const n=performance.getEntriesByType('navigation')[0];return {title:document.title,url:location.pathname,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth+2,domReadyMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),lcpMs:Math.round(window.__audit?.lcp||0),cls:+(window.__audit?.cls||0).toFixed(4),visibleBrokenImages:[...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight&&i.getBoundingClientRect().bottom>0&&i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')?.split('?')[0]),unnamedButtons:[...document.querySelectorAll('button')].filter(b=>!b.closest('[aria-hidden="true"]')&&!b.textContent.trim()&&!b.getAttribute('aria-label')&&!b.getAttribute('aria-labelledby')&&!b.getAttribute('title')).map(b=>b.outerHTML.slice(0,600))}})()`);
    const screenshot = await command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join(output, `${name}.png`), Buffer.from(screenshot.data, "base64"));
    const page = { name, path, ...metrics, runtimeErrors: [...errors] };
    report.pages.push(page); console.log("BROWSER", JSON.stringify(page));
  }
  await writeFile(join(output, "results.json"), JSON.stringify(report, null, 2));
  if (report.pages.some(page => page.runtimeErrors.length || page.overflow || page.visibleBrokenImages.length)) process.exitCode = 1;
  await command("Browser.close").catch(() => undefined);
} finally {
  socket?.close(); child.kill();
  await delay(1000);
  // Only remove the exact temporary profile created by this script.
  const tempRelative = relative(resolve(tmpdir()), resolve(profile));
  if (tempRelative.startsWith("aabru-browser-audit-") && !tempRelative.includes("..") && !tempRelative.includes("/") && !tempRelative.includes("\\")) {
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => undefined);
  }
}
