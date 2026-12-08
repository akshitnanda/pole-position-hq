import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nativeRequire = createRequire(import.meta.url);
function loadModule(relative, mocks = {}) {
  const filename = path.resolve(root, relative);
  const code = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiledModule = { exports: {} };
  const require = specifier => {
    if (specifier in mocks) return mocks[specifier];
    if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return nativeRequire(specifier);
    const target = specifier.startsWith("@/") ? specifier.slice(2) : path.relative(root, path.resolve(path.dirname(filename), specifier));
    return loadModule(`${target}.ts`, mocks);
  };
  new Function("require", "module", "exports", code)(require, compiledModule, compiledModule.exports);
  return compiledModule.exports;
}
const recovery = loadModule("lib/dashboard-recovery.ts");
const historical = JSON.parse(readFileSync(path.join(root, "tests/fixtures/dashboard-historical.json"), "utf8"));
function fixture(now = Date.now()) {
  const data = structuredClone(historical);
  // Contract timestamps, not a claim that this historical race happened today.
  data.generatedAt = new Date(now - 60_000).toISOString();
  data.season = new Date(now).getUTCFullYear();
  return data;
}
function outage(previous) {
  const data = structuredClone(previous);
  data.generatedAt = new Date(Date.parse(previous.generatedAt) + 30_000).toISOString();
  data.timingTower.entries = []; data.timingTower.status = "empty";
  data.standings = []; data.trackMap.cars = [];
  return data;
}

test("empty 200 preserves the whole checkpoint, original receipts and session, without restoring live flags", () => {
  const good = fixture();
  good.raceControl = { flag: "Red", message: "Historical flag", events: [{ id: "old" }], countdownEndsAt: good.generatedAt };
  good.sources.telemetry.status = "live";
  const poor = outage(good);
  poor.timingTower.session = { ...good.timingTower.session, sessionKey: 99999, circuitName: "Other race" };
  poor.teamRadio.clips = [{ id: "new unrelated clip" }];
  const result = recovery.chooseDashboardSnapshot(poor, good);
  assert.equal(result.generatedAt, good.generatedAt);
  assert.deepEqual(result.timingTower, good.timingTower);
  assert.deepEqual(result.teamRadio, good.teamRadio);
  assert.equal(result.sources.telemetry.updatedAt, good.sources.telemetry.updatedAt);
  assert.equal(result.sources.telemetry.status, "cached");
  assert.equal(result.liveTiming.connection, "offline");
  assert.deepEqual(result.raceControl.events, []);
  assert.equal(result.raceControl.flag, "Idle");
  assert.equal(good.raceControl.flag, "Red");
  assert.equal(good.sources.telemetry.status, "live");
});

test("a complete new session replaces the checkpoint and a supplementary outage remains explicit", () => {
  const previous = fixture();
  const next = fixture();
  next.generatedAt = new Date().toISOString();
  next.timingTower.session.sessionKey = 99999;
  next.teamRadio.clips = []; next.teamRadio.status = "empty";
  next.sources.teamRadio.status = "empty";
  const result = recovery.chooseDashboardSnapshot(next, previous);
  assert.equal(result, next);
  assert.equal(result.recovery, undefined);
  assert.equal(result.teamRadio.clips.length, 0);
  assert.equal(result.timingTower.session.sessionKey, 99999);
});

test("expired, future, cross-season and malformed checkpoints do not masquerade as current evidence", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  const good = fixture(now);
  const poor = outage(good);
  for (const old of [
    { ...good, generatedAt: "2026-01-01T00:00:00Z" },
    { ...good, season: 2025 },
    { ...good, generatedAt: "2027-01-01T00:00:00Z" },
    { ...good, generatedAt: "invalid" },
  ]) assert.equal(recovery.chooseDashboardSnapshot(poor, old, "browser", now), poor);
  assert.equal(recovery.isDashboardSnapshot({ generatedAt: good.generatedAt, season: 2026 }), false);
  assert.equal(recovery.chooseDashboardSnapshot(poor, null), poor);
});

test("a fresh assembly of an older race cannot silently replace the known newer race", () => {
  const previous = fixture();
  const older = fixture();
  older.generatedAt = new Date().toISOString();
  older.timingTower.session.dateStart = "2025-01-01T00:00:00Z";
  const result = recovery.chooseDashboardSnapshot(older, previous);
  assert.equal(result.timingTower.session.dateStart, previous.timingTower.session.dateStart);
  assert.equal(result.generatedAt, previous.generatedAt);
});

test("HTTP refresh integration retains empty responses, rejects malformed bodies and persists recovery", async () => {
  const { configureStore } = nativeRequire("@reduxjs/toolkit");
  const { createApi, fetchBaseQuery } = nativeRequire("@reduxjs/toolkit/query/react");
  const saved = [];
  const good = fixture();
  let response = outage(good);
  const { dashboardApi } = loadModule("lib/store/dashboard-api.ts", {
    "@reduxjs/toolkit/query/react": { createApi, fetchBaseQuery: config => fetchBaseQuery({ ...config, timeout: 100, baseUrl: "https://fixture.invalid/", fetchFn: async () => Response.json(response) }) },
    "@/lib/offline-cache": { saveDashboardSnapshot: async data => saved.push(structuredClone(data)) },
    "@/lib/live-stream": { connectLiveTimingStream: () => ({ close() {} }) },
    "@/lib/analytics": { markWebSocketLag() {} },
  });
  const store = configureStore({ reducer: { [dashboardApi.reducerPath]: dashboardApi.reducer }, middleware: getDefault => getDefault().concat(dashboardApi.middleware) });
  const refresh = () => store.dispatch(dashboardApi.endpoints.getDashboard.initiate(undefined, { forceRefetch: true, subscribe: false }));
  try {
    await store.dispatch(dashboardApi.util.upsertQueryData("getDashboard", undefined, good));
    await refresh();
    const retained = dashboardApi.endpoints.getDashboard.select()(store.getState()).data;
    assert.equal(retained.generatedAt, good.generatedAt);
    assert.equal(retained.recovery.source, "previous-response");
    response = { malformed: true };
    const invalid = await refresh();
    assert.equal(invalid.error.status, "CUSTOM_ERROR");
    assert.equal(invalid.data.generatedAt, good.generatedAt);
    response = fixture(); response.generatedAt = new Date().toISOString(); response.timingTower.session.sessionKey = 54321;
    await refresh();
    assert.equal(dashboardApi.endpoints.getDashboard.select()(store.getState()).data.timingTower.session.sessionKey, 54321);
    assert.ok(saved.some(data => data.timingTower.session.sessionKey === 54321));
  } finally { store.dispatch(dashboardApi.util.resetApiState()); }
});

test("cold server failures return the actual partial payload once; warm cache keeps its original clock", async () => {
  const good = fixture();
  let data = outage(good), calls = 0, cached;
  const { getResilientDashboardData } = loadModule("lib/resilient-dashboard.ts", {
    "./runtime-config": { getEndpointConfig: async () => ({ openF1BaseUrl: "https://fixture.invalid", f1GraphqlEndpoint: "https://fixture.invalid/graphql" }) },
    "./dashboard-data": { getDashboardData: async () => { calls++; return data; } },
    "next/cache": { unstable_cache: task => async year => {
      // Cache-boundary contract only. Hosting durability/revalidation is verified separately.
      if (cached) return structuredClone(cached);
      cached = await task(year); return cached;
    } },
  });
  assert.deepEqual(await getResilientDashboardData(), data);
  assert.equal(calls, 1);
  data = good;
  await getResilientDashboardData();
  data = outage(good);
  const result = await getResilientDashboardData();
  assert.equal(result.generatedAt, good.generatedAt);
  assert.equal(result.recovery.source, "server-cache");
  assert.equal(calls, 2);
});

test("one collection budget aborts hung providers and later stages without another retry window", async () => {
  const budget = loadModule("lib/dashboard-request-budget.ts");
  const started = performance.now();
  await budget.runWithDashboardBudget(async () => {
    const signal = budget.dashboardRequestSignal(1000);
    let timeout;
    try {
      await Promise.race([new Promise(resolve => signal.addEventListener("abort", resolve, { once: true })), new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Budget did not abort")), 500); })]);
    } finally { clearTimeout(timeout); }
    assert.equal(budget.dashboardBudgetExpired(), true);
    assert.equal(budget.dashboardRequestSignal(1000).aborted, true);
  }, 30);
  assert.ok(performance.now() - started < 1000);
});
