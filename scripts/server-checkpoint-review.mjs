import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { cp, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

// An isolated copy of the build prevents synthetic ISR/cache data from reaching
// the normal local app. Only the child process's cache clock is accelerated.
const root = process.cwd();
const harness = path.join(root, ".acceptance", "checkpoint-server");
const report = { capturedAt: new Date().toISOString(), method: "Real production Next server; isolated build/cache; synthetic raw providers; child-only accelerated wall/performance clocks for 120s TTL; real process restart", stages: [], errors: [] };
await mkdir(harness, { recursive: true });
const build = path.join(root, ".next");
await cp(build, path.join(harness, ".next"), { recursive: true, filter: source => source !== path.join(build, "cache") });
await writeFile(path.join(harness, "package.json"), '{"private":true,"scripts":{}}');
const clockPath = path.join(harness, "clock.json");
await writeFile(clockPath, "0");
const preload = path.join(harness, "clock.cjs");
await writeFile(preload, `const fs=require('node:fs');const offset=()=>Number(fs.readFileSync(${JSON.stringify(clockPath)},'utf8'));const now=Date.now;Date.now=()=>now()+offset();const pnow=performance.now.bind(performance);Object.defineProperty(performance,'now',{value:()=>pnow()+offset()});`);
let failed = false, hits = 0, outageHits = 0, child, logs = "";
const session = { session_key: 998877, meeting_key: 9988, session_name: "Race", session_type: "Race", date_start: "2026-11-01T13:00:00Z", date_end: "2026-11-01T15:00:00Z", circuit_short_name: "Checkpoint contract fixture", country_name: "Fixture", country_code: "TST", location: "Fixture", gmt_offset: "00:00:00", is_cancelled: false };
const provider = createServer((request, response) => {
  hits++;
  response.setHeader("Content-Type", "application/json");
  if (failed) { outageHits++; response.writeHead(503); response.end('{"error":"Synthetic provider outage"}'); return; }
  const endpoint = new URL(request.url, "http://fixture").pathname.split("/").at(-1);
  let data = [];
  if (endpoint === "sessions") data = [session];
  if (endpoint === "graphql") data = { data: { findManySeasonDriverStanding: [] } };
  if (endpoint === "drivers") data = [1, 2].map(n => ({ driver_number: n, session_key: session.session_key, first_name: "Contract", last_name: `Driver ${n}`, full_name: `Contract Driver ${n}`, name_acronym: `CD${n}`, team_name: "Fixture", team_colour: "e10600", headshot_url: null }));
  if (endpoint === "session_result") data = [1, 2].map(n => ({ driver_number: n, position: n, number_of_laps: 2, dnf: false, dns: false, dsq: false }));
  if (endpoint === "laps") data = [1, 2].flatMap(n => [1, 2].map(lap => ({ driver_number: n, lap_number: lap, lap_duration: 90 + n, duration_sector_1: 30, duration_sector_2: 30, duration_sector_3: 30 + n, date_start: session.date_start })));
  response.end(JSON.stringify(data));
});
await new Promise(resolve => provider.listen(0, "127.0.0.1", resolve));
const providerBase = `http://127.0.0.1:${provider.address().port}`;
const port = 3014;
const url = `http://127.0.0.1:${port}/api/dashboard`;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function start() {
  child = spawn(process.execPath, ["--require", preload, path.join(root, "node_modules/next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: harness, windowsHide: true, env: { ...process.env, OPENF1_API_BASE_URL: providerBase, F1_GRAPHQL_ENDPOINT: `${providerBase}/graphql`, EDGE_CONFIG: "", F1_FANTASY_API_BASE_URL: "", NVIDIA_API_KEY: "", NODE_ENV: "production" }, stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", data => { logs += data; }); child.stderr.on("data", data => { logs += data; });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error("Isolated Next server exited before readiness");
    try { const response = await fetch(`http://127.0.0.1:${port}/api/runtime-config`, { signal: AbortSignal.timeout(1000) }); if (response.ok) return; } catch {}
    await pause(100);
  }
  throw new Error("Isolated server readiness timed out");
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const current = child;
  await new Promise(resolve => { current.once("exit", resolve); current.kill(); });
}
async function dashboard() {
  const response = await fetch(url, { signal: AbortSignal.timeout(35000), cache: "no-store" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response.json();
}
try {
  await start();
  const first = await dashboard();
  assert.equal(first.timingTower.session?.sessionKey, session.session_key);
  assert.equal(first.timingTower.entries.length, 2);
  assert.ok(hits > 0, "a new provider scope must not inherit another provider's cache");
  report.stages.push({ stage: "seed", rows: 2, capturedAt: first.generatedAt, providerRequests: hits });
  failed = true;
  await writeFile(clockPath, "125000");
  const stale = await dashboard();
  assert.equal(stale.generatedAt, first.generatedAt);
  assert.equal(stale.timingTower.entries.length, 2);
  assert.equal(stale.recovery?.source, "server-cache");
  for (let i = 0; i < 60 && outageHits === 0; i++) await pause(250);
  assert.ok(outageHits > 0, "cache expiry must actually attempt the failing raw provider");
  // Allow background revalidation to fail and finish before process restart.
  await pause(2500);
  const afterFailure = await dashboard();
  assert.equal(afterFailure.generatedAt, first.generatedAt);
  assert.equal(afterFailure.timingTower.entries.length, 2);
  report.stages.push({ stage: "expired + upstream 503", originalCapturePreserved: true, rows: 2, outageRequests: outageHits });
  await stop();
  await start();
  const restarted = await dashboard();
  assert.equal(restarted.generatedAt, first.generatedAt);
  assert.equal(restarted.timingTower.entries.length, 2);
  assert.equal(restarted.recovery?.source, "server-cache");
  report.stages.push({ stage: "process restarted during outage", rows: 2, originalCapturePreserved: true });
} catch (error) { report.errors.push(error.stack ?? String(error)); process.exitCode = 1; }
finally {
  await stop(); await new Promise(resolve => provider.close(resolve));
  await writeFile(".acceptance/server-checkpoint.json", JSON.stringify(report, null, 2));
  await writeFile(path.join(harness, "server.log"), logs);
  console.log(JSON.stringify(report, null, 2));
}
