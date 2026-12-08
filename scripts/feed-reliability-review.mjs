import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";

const base = process.env.ACCEPTANCE_URL ?? "http://127.0.0.1:3012";
const historical = JSON.parse(await readFile("tests/fixtures/dashboard-historical.json", "utf8"));
const report = { capturedAt: new Date().toISOString(), fixture: "Historical 4 November snapshot; fixed browser clock 5 November; synthetic outage/recovery variants", runs: [], errors: [] };
await mkdir(".acceptance", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
function emptySnapshot() {
  const data = structuredClone(historical);
  data.generatedAt = "2026-11-05T10:00:00Z";
  data.standings = []; data.nextSession = null; data.nextSessions = []; data.telemetrySession = null;
  data.telemetrySamples = []; data.telemetryInsights = null; data.telemetryDriverId = null; data.telemetryDriverLabel = null;
  data.timingTower = { session: null, entries: [], status: "empty", updatedAt: null, note: "Synthetic provider outage: no timing returned." };
  data.strategy = { session: null, drivers: [], totalLaps: 0, status: "empty", updatedAt: null, note: "Synthetic outage" };
  data.telemetryComparison = { session: null, traces: [], status: "empty", updatedAt: null, note: "Synthetic outage" };
  data.teamRadio = { session: null, clips: [], status: "empty", updatedAt: null, note: "Synthetic outage" };
  data.raceControl = { flag: "Idle", message: "No connected feed", events: [], countdownEndsAt: null };
  data.trackMap = { circuitName: "Circuit unavailable", layoutKey: "fallback", cars: [] };
  for (const feed of Object.values(data.sources)) { feed.status = "empty"; feed.updatedAt = null; }
  return data;
}
async function prepare(context) {
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date("2026-11-05T12:00:00Z"));
  page.on("pageerror", error => report.errors.push(error.message));
  await page.route("**/api/live-timing", route => route.abort());
  return page;
}
async function refresh(page) {
  await page.getByRole("button", { name: "Refresh dashboard data" }).click();
  await page.getByRole("button", { name: "Refresh dashboard data" }).waitFor();
  await page.waitForFunction(() => !document.querySelector('[aria-label="Refresh dashboard data"]')?.disabled);
}
try {
  for (const [name, width, height] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: name === "desktop" ? "dark" : "light", reducedMotion: "reduce" });
    const page = await prepare(context);
    let mode = "empty";
    const recovered = structuredClone(historical);
    recovered.generatedAt = "2026-11-05T11:00:00Z";
    recovered.timingTower.session = { ...recovered.timingTower.session, sessionKey: 98765, sessionName: "Recovery check" };
    await page.route("**/api/dashboard", route => {
      if (mode === "503") return route.fulfill({ status: 503, json: { error: "Synthetic outage" } });
      if (mode === "malformed") return route.fulfill({ json: { malformed: true } });
      return route.fulfill({ json: mode === "good" ? historical : mode === "recovered" ? recovered : emptySnapshot() });
    });
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 90000 });
    await refresh(page);
    await page.getByRole("region", { name: "Compact race desk", exact: true }).getByText("Field unavailable", { exact: true }).waitFor();
    const recoveryPanel = page.getByRole("region", { name: "Feed recovery", exact: true });
    assert.ok(await recoveryPanel.getByText(/Some feeds are unavailable/).isVisible());
    mode = "good";
    await refresh(page);
    await page.getByRole("heading", { name: "Mexico City · Race", exact: true }).waitFor();
    // Check real IndexedDB persistence, not an application mock.
    await page.waitForFunction(() => new Promise(resolve => {
      const request = indexedDB.open("pole-position-hq", 1);
      request.onsuccess = () => { const db = request.result; const tx = db.transaction("session-snapshots", "readonly"); const all = tx.objectStore("session-snapshots").getAll(); all.onsuccess = () => { resolve(all.result.some(item => item.payload?.generatedAt === "2026-11-04T15:13:33.358Z")); db.close(); }; };
      request.onerror = () => resolve(false);
    }));
    mode = "empty";
    await refresh(page);
    await recoveryPanel.getByRole("heading", { name: "Keep reading a preserved snapshot.", exact: true }).waitFor();
    assert.ok(await page.getByRole("heading", { name: "Mexico City · Race", exact: true }).isVisible());
    await recoveryPanel.getByRole("link", { name: "Inspect source receipts ↓", exact: true }).click();
    assert.equal(await page.locator("#source-health").getAttribute("open"), "");
    await page.locator("#source-health > summary").click();
    await recoveryPanel.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.acceptance/reliability-${name}-retained.png` });
    const axe = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map(item => item.id);
    assert.deepEqual(axe, []);
    for (const failure of ["malformed", "503"]) {
      mode = failure;
      await refresh(page);
      await page.getByText(/latest refresh failed/).waitFor();
      assert.ok(await page.getByRole("heading", { name: "Mexico City · Race", exact: true }).isVisible());
    }
    mode = "empty";
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Mexico City · Race", exact: true }).waitFor();
    await context.setOffline(true);
    await page.getByText(/You are offline. The dashboard keeps/).waitFor();
    assert.ok(await page.getByRole("heading", { name: "Mexico City · Race", exact: true }).isVisible());
    await context.setOffline(false);
    mode = "recovered";
    await refresh(page);
    await page.getByRole("heading", { name: "Mexico City · Recovery check", exact: true }).waitFor();
    assert.equal(await page.getByRole("region", { name: "Feed recovery", exact: true }).count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: `.acceptance/reliability-${name}-recovered.png` });
    report.runs.push({ name, coldEmpty: "explicit", empty200: "whole checkpoint retained", malformedAnd503: "retained", reload: "restored from real IndexedDB", offline: "retained", recovery: "new complete session replaces checkpoint", accessibility: axe });
    await context.close();
  }
  for (const storage of ["denied", "quota", "corrupt", "expired"]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    if (storage === "denied") await context.addInitScript(() => Object.defineProperty(window, "indexedDB", { get() { throw new DOMException("Disabled by contract fixture", "SecurityError"); } }));
    if (storage === "quota") await context.addInitScript(() => { IDBObjectStore.prototype.put = function () { throw new DOMException("Quota fixture", "QuotaExceededError"); }; });
    const page = await prepare(context);
    let data = emptySnapshot();
    await page.route("**/api/dashboard", route => route.fulfill({ json: data }));
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 90000 });
    await refresh(page);
    if (["corrupt", "expired"].includes(storage)) {
      await page.evaluate(async ({ storage, historical }) => new Promise((resolve, reject) => {
        const request = indexedDB.open("pole-position-hq", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("session-snapshots", { keyPath: "id" });
        request.onsuccess = () => {
          const db = request.result;
          const payload = storage === "corrupt" ? { invalid: true } : { ...historical, generatedAt: "2025-01-01T00:00:00Z", season: 2025 };
          const tx = db.transaction("session-snapshots", "readwrite"); tx.objectStore("session-snapshots").put({ id: storage, generatedAt: payload.generatedAt, payload });
          tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
        };
      }), { storage, historical });
      await page.reload({ waitUntil: "domcontentloaded" });
      await refresh(page);
    }
    await page.getByRole("region", { name: "Compact race desk", exact: true }).getByText("Field unavailable", { exact: true }).waitFor();
    data = historical;
    await refresh(page);
    await page.getByRole("heading", { name: "Mexico City · Race", exact: true }).waitFor();
    report.runs.push({ storage, result: "bad/unavailable storage does not break cold or recovered rendering" });
    await context.close();
  }
  assert.deepEqual(report.errors, []);
} catch (error) { report.errors.push(error.stack ?? String(error)); process.exitCode = 1; }
finally { await browser.close(); await writeFile(".acceptance/feed-reliability.json", JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2)); }
