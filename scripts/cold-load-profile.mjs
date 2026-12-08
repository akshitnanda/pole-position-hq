import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const base = process.env.ACCEPTANCE_URL ?? "http://127.0.0.1:3012";
const phase = process.env.PERFORMANCE_PHASE ?? "optimized";
await mkdir(".acceptance", { recursive: true });
const report = { phase, capturedAt: new Date().toISOString(), method: "3 fresh browser contexts; HTTP cache disabled; 1440x900; local production server; no throttling", runs: [] };
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (let index = 0; index < 3; index++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.setCacheDisabled", { cacheDisabled: true });
    await page.addInitScript(() => {
      window.__loadTasks = [];
      new PerformanceObserver(list => window.__loadTasks.push(...list.getEntries().map(entry => ({ startMs: entry.startTime, durationMs: entry.duration })))).observe({ type: "longtask", buffered: true });
    });
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForFunction(() => performance.getEntriesByName("pphq:interactive").length > 0, undefined, { timeout: 60000 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    // Headless Chrome can publish paint entries after the application marker.
    // Never silently record a missing paint as a zero-millisecond success.
    await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0, undefined, { timeout: 30000 });
    const run = await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      const scripts = resources.filter(entry => entry.name.includes("/_next/") && new URL(entry.name).pathname.endsWith(".js"));
      return {
        fcpMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
        observationEndMs: Math.round(performance.now()),
        interactiveMs: Math.round(performance.getEntriesByName("pphq:interactive")[0].startTime),
        ttfbMs: Math.round(navigation.responseStart),
        documentEndMs: Math.round(navigation.responseEnd),
        domInteractiveMs: Math.round(navigation.domInteractive),
        domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
        scriptTransferBytes: scripts.reduce((sum, entry) => sum + entry.transferSize, 0),
        scriptDecodedBytes: scripts.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
        longTasksMs: Math.round(window.__loadTasks.reduce((sum, task) => sum + task.durationMs, 0)),
        longTasks: window.__loadTasks.map(task => ({ startMs: Math.round(task.startMs), durationMs: Math.round(task.durationMs) })),
        stylesheets: resources.filter(entry => new URL(entry.name).pathname.endsWith(".css")).map(entry => ({ path: new URL(entry.name).pathname, startMs: Math.round(entry.startTime), endMs: Math.round(entry.responseEnd), transferred: entry.transferSize })),
        scripts: scripts.map(entry => ({ path: new URL(entry.name).pathname, transferred: entry.transferSize, decoded: entry.decodedBodySize })).sort((a, b) => b.decoded - a.decoded),
      };
    });
    report.runs.push(run);
    console.log(JSON.stringify({ sample: index + 1, ...run }));
    if (index === 2) await page.screenshot({ path: `.acceptance/${phase}-race.png` });
    await context.close();
  }
  report.medians = Object.fromEntries(["fcpMs", "interactiveMs", "ttfbMs", "scriptTransferBytes", "scriptDecodedBytes", "longTasksMs"].map(key => [key, report.runs.map(run => run[key]).sort((a, b) => a - b)[1]]));
  if (phase === "optimized") {
    for (const run of report.runs) assert.ok(run.scriptDecodedBytes < 900_000, "Initial JavaScript exceeds the 900 kB decoded budget; inspect deferred imports.");
    report.initialScriptBudget = "passed: all three loads below 900,000 decoded bytes";
  }
} finally {
  await browser.close();
  await writeFile(`.acceptance/performance-${phase}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ phase, medians: report.medians }));
}
