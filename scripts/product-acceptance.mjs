import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const base = process.env.ACCEPTANCE_URL ?? "http://127.0.0.1:3012";
const phase = process.env.ACCEPTANCE_PHASE ?? "review";
await mkdir(".acceptance", { recursive: true });
const report = { phase, serverMode: process.env.ACCEPTANCE_MODE ?? "development", capturedAt: new Date().toISOString(), base, runs: [], errors: [] };
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  // This generated build artifact is an explicitly historical fixture, never a live claim.
  let fixture;
  try { fixture = JSON.parse(await readFile(".acceptance/fixture.json", "utf8")); }
  catch { fixture = JSON.parse(await readFile(".next/server/app/api/dashboard.body", "utf8")); await writeFile(".acceptance/fixture.json", JSON.stringify(fixture)); }
  report.fixture = { generatedAt: fixture.generatedAt, drivers: fixture.standings.length, timingStatus: fixture.timingTower.status };
  for (const [name, width, height] of [["desktop", 1440, 900], ["mobile", 390, 844], ["tablet", 768, 1024]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", colorScheme: name === "desktop" ? "dark" : "light" });
    const page = await context.newPage();
    const run = { name, width, height, consoleErrors: [] }; report.runs.push(run);
    page.on("pageerror", error => run.consoleErrors.push(error.message));
    await page.route("**/api/dashboard", route => route.fulfill({ json: fixture }));
    await page.route("**/api/live-timing", route => route.abort());
    const start = performance.now();
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.getByRole("button", { name: "Driver studio", exact: true }).waitFor({ timeout: 120000 });
    // A deliberate refresh applies the fixture after SSR seeds the query cache.
    await page.getByRole("button", { name: "Refresh dashboard data" }).click();
    if (fixture.timingTower.session) await page.getByRole("region", { name: "Race cockpit" }).getByText(`${fixture.timingTower.session.circuitName} · ${fixture.timingTower.session.sessionName}`, { exact: true }).waitFor();
    run.readyMs = Math.round(performance.now() - start);
    run.performance = await page.evaluate(() => ({ paints: performance.getEntriesByType("paint").map(p => ({ name: p.name, ms: Math.round(p.startTime) })), transferredBytes: performance.getEntriesByType("resource").reduce((sum, p) => sum + p.transferSize, 0) }));
    run.pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(run.pageWidth <= width, `${name}: horizontal overflow`);
    await page.screenshot({ path: `.acceptance/${phase}-${name}-race.png` });
    const guide = page.locator("details").filter({ has: page.locator("summary", { hasText: "New to the race desk?" }) });
    assert.equal(await guide.getAttribute("open"), null);
    await guide.locator("summary").focus();
    await page.keyboard.press("Enter");
    assert.ok(await guide.getByRole("heading", { name: "Read the timing", exact: true }).isVisible());
    assert.ok(await guide.getByText("Keyboard controls", { exact: true }).isVisible());
    run.guideAccessibility = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map(v => ({ id: v.id, impact: v.impact }));
    assert.deepEqual(run.guideAccessibility, [], `${name}: expanded reading guide accessibility violations`);
    await page.screenshot({ path: `.acceptance/${phase}-${name}-guide.png` });
    await guide.locator("summary").press("Enter");
    const drawer = page.locator(".race-feed-drawer");
    assert.equal(await drawer.getAttribute("open"), null);
    await drawer.locator("summary").focus();
    await page.keyboard.press("Space");
    assert.notEqual(await drawer.getAttribute("open"), null);
    assert.ok((await drawer.boundingBox()).height > 100);
    run.feedAccessibility = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map(v => ({ id: v.id, impact: v.impact }));
    assert.deepEqual(run.feedAccessibility, [], `${name}: expanded feed accessibility violations`);
    await page.screenshot({ path: `.acceptance/${phase}-${name}-feeds.png` });
    await drawer.locator("summary").press("Space");
    run.guideAndFeeds = "passed: keyboard open/close; explanatory content available; feeds collapsed initially";
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.keyboard.press("2");
    await page.getByRole("heading", { name: "Build a race read you can trace.", exact: true }).waitFor();
    await page.keyboard.press("Shift+1");
    assert.ok(await page.getByRole("heading", { name: "Build a race read you can trace.", exact: true }).isVisible());
    await page.keyboard.press("1");
    await page.getByRole("heading", { name: "Read the race. Follow your driver.", exact: true }).waitFor();
    run.workspaceHotkeys = "passed: 2 opens Analysis, 1 returns to Race room, modified shortcut ignored";
    await page.getByRole("link", { name: "Jump to timing ↓", exact: true }).click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "race-timing");
    assert.ok((await page.locator("#race-timing").boundingBox()).y < 50);
    await page.getByRole("link", { name: "Track & brief ↓", exact: true }).click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "race-evidence");
    run.raceAnchors = "passed: timing and evidence links scroll and transfer keyboard focus";
    run.accessibility = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map(v => ({ id: v.id, impact: v.impact, count: v.nodes.length, examples: v.nodes.slice(0, 2).map(n => n.target) }));
    for (const panel of await page.locator(".deferred-race-panel").all()) {
      await panel.scrollIntoViewIfNeeded();
      assert.ok((await panel.boundingBox()).height > 100, `${name}: secondary panel failed to lay out`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: overflow after secondary panels were revealed`);
    await page.screenshot({ path: `.acceptance/${phase}-${name}-secondary.png` });
    run.deferredPanels = "passed: all secondary panels reveal on scroll without horizontal overflow";
    await page.getByRole("button", { name: "Driver studio", exact: true }).click();
    const studioStarted = performance.now();
    await page.locator('[data-scene-status="ready"], [data-scene-status="static"]').waitFor({ timeout: 30000 });
    run.scene = { status: await page.locator('[data-scene-status]').getAttribute('data-scene-status'), settledMs: Math.round(performance.now() - studioStarted), reducedMotion: true };
    await page.getByRole("textbox", { name: "Search drivers" }).fill("Ferrari");
    assert.ok(await page.getByRole("button", { name: /^Select .*Ferrari/ }).count() > 0);
    await page.getByRole("button", { name: /^Select .*Ferrari/ }).first().click();
    const target = fixture.standings.find(driver => driver.teamName.includes("Ferrari"));
    await page.waitForFunction(name => document.getElementById("driver-showcase-name")?.textContent.replace(/\s/g, "") === name.replace(/\s/g, ""), target.fullName);
    assert.equal(await page.evaluate(() => document.activeElement.id), "driver-showcase-name");
    await page.screenshot({ path: `.acceptance/${phase}-${name}-studio.png` });
    run.studioAccessibility = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map(v => ({ id: v.id, impact: v.impact, count: v.nodes.length }));
    await page.getByRole("button", { name: "Switch to static artwork" }).click();
    await page.locator('[data-scene-status="static"]').waitFor();
    assert.equal(await page.locator('[data-scene-status] canvas').count(), 0);
    run.staticFallback = "passed; canvas released";
    await page.getByRole("button", { name: "Compare drivers", exact: true }).click();
    assert.ok(await page.getByRole("combobox", { name: "Comparison driver" }).isVisible());
    await page.getByRole("button", { name: "Close race stats" }).press("Shift+Tab");
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Comparison driver");
    await page.screenshot({ path: `.acceptance/${phase}-${name}-compare.png` });
    await page.getByRole("combobox", { name: "Comparison driver" }).press("Escape");
    assert.match(await page.evaluate(() => document.activeElement.textContent), /Compare drivers/);
    await page.getByRole("button", { name: "Open driver briefing", exact: true }).click();
    await page.getByRole("button", { name: "Keep brief", exact: true }).click();
    if (width >= 1100) {
      await page.getByRole("button", { name: /Saved briefs/ }).click();
      assert.ok(await page.getByRole("textbox", { name: "Search saved briefs" }).isVisible());
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Search saved briefs");
      await page.locator("details > summary").filter({ hasText: "Saved briefs" }).click();
      await page.getByRole("navigation", { name: "Race workspaces" }).getByRole("button", { name: /^Race room/ }).click();
      await page.getByRole("navigation", { name: "Race workspaces" }).getByRole("button", { name: /^Analysis desk/ }).click();
      await page.getByRole("button", { name: "Kept", exact: true }).waitFor();
      assert.equal(await page.getByRole("textbox", { name: "Search saved briefs" }).isVisible(), false);
      await page.getByRole("button", { name: /Saved briefs/ }).click();
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")), "Search saved briefs");
      await page.getByRole("button", { name: /Export all briefs/ }).click();
      const exportText = await page.getByRole("textbox", { name: "Export text" }).inputValue();
      await page.getByRole("button", { name: "Select text", exact: true }).click();
      const selection = await page.getByRole("textbox", { name: "Export text" }).evaluate(element => ({ start: element.selectionStart, end: element.selectionEnd, readonly: element.readOnly }));
      assert.deepEqual(selection, { start: 0, end: exportText.length, readonly: true });
      await page.getByRole("textbox", { name: "Export text" }).press("Escape");
      run.libraryRevisitAndExport = "passed: explicit reopen, full manual selection, readonly preview";
    }
    run.interactions = "passed";
    assert.deepEqual(run.consoleErrors, [], `${name}: browser runtime errors`);
    assert.deepEqual(run.accessibility, [], `${name}: race desk accessibility violations`);
    assert.deepEqual(run.studioAccessibility, [], `${name}: studio accessibility violations`);
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 600 } });
  await context.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "webgl2" || type === "webgl") return null;
      return original.call(this, type, ...args);
    };
  });
  const page = await context.newPage();
  const stale = structuredClone(fixture);
  stale.standings = stale.standings.map(driver => ({ ...driver, standingsAvailable: false }));
  stale.generatedAt = "2026-01-01T00:00:00Z";
  stale.timingTower = { ...stale.timingTower, entries: [], status: "empty", updatedAt: null };
  let failRefresh = false;
  await page.route("**/api/dashboard", route => failRefresh ? route.fulfill({ status: 503, json: { error: "Acceptance fixture outage" } }) : route.fulfill({ json: stale }));
  await page.route("**/api/live-timing", route => route.abort());
  await page.goto(base, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.getByRole("button", { name: "Refresh dashboard data" }).click();
  await page.getByRole("region", { name: "Race cockpit" }).getByText(/Unavailable timing/).waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "Driver studio", exact: true }).click();
  await page.getByText(/Standings and career totals are unavailable/).waitFor();
  await page.locator('[data-scene-status="static"]').waitFor();
  assert.ok(await page.getByRole("button", { name: "Pause 3D rotation" }).isDisabled());
  const strategyDriver = stale.strategy.drivers.find(item => item.stints.length && stale.standings.some(driver => driver.id === item.driverId));
  if (strategyDriver) {
    await page.getByRole("combobox", { name: "Showcase driver" }).selectOption(strategyDriver.driverId);
    await page.getByRole("button", { name: "Race stats", exact: true }).click();
    await page.getByRole("button", { name: "Strategy", exact: true }).click();
    await page.getByText(/Strategy source:/).waitFor();
    await page.getByRole("button", { name: "Close race stats" }).click();
  }
  failRefresh = true;
  await page.getByRole("button", { name: "Refresh dashboard data" }).click();
  await page.getByText(/latest refresh failed/).waitFor();
  assert.ok(await page.getByRole("button", { name: "Driver studio", exact: true }).isVisible());
  await page.screenshot({ path: `.acceptance/${phase}-failed-refresh.png` });
  report.failureFixture = { staleSnapshot: stale.generatedAt, timing: "empty", refresh: "503 retains dashboard", webglUnavailable: "static artwork, rotation disabled", strategyWithoutTiming: strategyDriver ? "passed" : "no fixture record", shortViewport: "1440x600" };
  await context.close();
  const debugContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const debugPage = await debugContext.newPage();
  const debugErrors = [];
  debugPage.on("pageerror", error => debugErrors.push(error.message));
  await debugPage.route("**/api/dashboard", route => route.fulfill({ json: fixture }));
  await debugPage.route("**/api/live-timing", route => route.abort());
  await debugPage.goto(`${base}/?debug=1`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await debugPage.getByRole("navigation", { name: "Race workspaces" }).getByRole("button", { name: /^Analysis desk/ }).click();
  await debugPage.locator(".f1-suite").waitFor({ timeout: 30000 });
  assert.deepEqual(debugErrors, []);
  report.deferredDebugSuite = "passed: loaded on engineering Analysis entry";
  await debugContext.close();
} catch (error) { report.errors.push(error.stack ?? String(error)); process.exitCode = 1; }
finally { await browser.close(); await writeFile(`.acceptance/${phase}.json`, JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2)); }
