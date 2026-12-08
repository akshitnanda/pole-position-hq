import type { DashboardData } from "./types";

export const CHECKPOINT_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

// Persisted data is an optional optimization, never a prerequisite for rendering.
export function isDashboardSnapshot(value: unknown): value is DashboardData {
  if (!object(value) || typeof value.generatedAt !== "string" || !Number.isFinite(Date.parse(value.generatedAt)) || !Number.isInteger(value.season)) return false;
  const arrays = ["standings", "nextSessions", "telemetrySamples", "weekendWeather"];
  if (!arrays.every(key => Array.isArray(value[key]))) return false;
  if (!(value.standings as unknown[]).every(driver => object(driver) && ["id", "fullName", "teamName", "abbreviation", "teamColor"].every(key => typeof driver[key] === "string") && Array.isArray(driver.paceSeries) && object(driver.sectorAverages) && object(driver.sentiment))) return false;
  for (const [key, array] of [["timingTower", "entries"], ["strategy", "drivers"], ["telemetryComparison", "traces"], ["teamRadio", "clips"], ["raceControl", "events"], ["activity", "items"], ["fantasy", "topValue"], ["raceIntelligence", "timingDeltas"], ["trackMap", "cars"]]) {
    if (!object(value[key]) || !Array.isArray(value[key][array])) return false;
  }
  const timing = value.timingTower as Record<string, unknown>;
  if (timing.session !== null && (!object(timing.session) || !Number.isFinite(timing.session.sessionKey) || typeof timing.session.circuitName !== "string")) return false;
  if (!(timing.entries as unknown[]).every(entry => object(entry) && typeof entry.driverId === "string" && typeof entry.fullName === "string" && object(entry.sectors) && object(entry.sectorStates))) return false;
  const sources = value.sources;
  return object(value.liveTiming) && object(sources) && ["schedule", "weather", "telemetry", "fantasy", "activity", "raceIntel", "teamRadio"].every(key => object(sources[key]));
}

export function primarySnapshotQuality(data: DashboardData) {
  const timing = data.timingTower?.session && data.timingTower.entries.length > 0 && ["live", "cached"].includes(data.timingTower.status);
  const standings = data.standings.some(driver => driver.standingsAvailable !== false && !driver.id.startsWith("fallback-"));
  // A complete race desk outranks identities alone. Never splice two sessions.
  return (timing ? 4 : 0) + (standings ? 2 : data.standings.length ? 1 : 0);
}

export function canRetainSnapshot(data: DashboardData, season: number, now = Date.now()) {
  if (!isDashboardSnapshot(data)) return false;
  const age = now - Date.parse(data.generatedAt);
  return data.season === season && age >= -60_000 && age <= CHECKPOINT_MAX_AGE_MS && primarySnapshotQuality(data) > 0;
}

export function retainSnapshot(data: DashboardData, source: NonNullable<DashboardData["recovery"]>["source"], requestedAt: string, reason: string): DashboardData {
  // Dashboard payloads are JSON. Serializing also unwraps Immer cache drafts;
  // structuredClone cannot clone those proxies during an RTK merge.
  const snapshot: DashboardData = JSON.parse(JSON.stringify(data));
  snapshot.recovery = { source, requestedAt, reason };
  snapshot.liveTiming = { ...snapshot.liveTiming, connection: "offline", receivedAt: null, latencyMs: 0 };
  snapshot.raceControl = { flag: "Idle", message: "Race control is not restored from an older checkpoint.", countdownEndsAt: null, events: [] };
  for (const feed of Object.values(snapshot.sources)) if (feed.status === "live") feed.status = "cached";
  for (const feed of [snapshot.timingTower, snapshot.strategy, snapshot.telemetryComparison, snapshot.teamRadio]) if (feed.status === "live") feed.status = "cached";
  return snapshot;
}

export function chooseDashboardSnapshot(incoming: DashboardData, previous: DashboardData | null | undefined, source: NonNullable<DashboardData["recovery"]>["source"] = "previous-response", now = Date.now()): DashboardData {
  if (!previous || !canRetainSnapshot(previous, incoming.season, now)) return incoming;
  const incomingQuality = primarySnapshotQuality(incoming);
  const previousQuality = primarySnapshotQuality(previous);
  const incomingRace = Date.parse(incoming.timingTower.session?.dateStart ?? "");
  const previousRace = Date.parse(previous.timingTower.session?.dateStart ?? "");
  const olderRace = Number.isFinite(incomingRace) && Number.isFinite(previousRace) && incomingRace < previousRace;
  if (incomingQuality < previousQuality || incomingQuality === 0 || olderRace || Date.parse(incoming.generatedAt) < Date.parse(previous.generatedAt)) {
    return retainSnapshot(previous, source, new Date(now).toISOString(), "The latest response has less usable race evidence. Showing the complete earlier checkpoint; no sessions were combined.");
  }
  return incoming;
}
