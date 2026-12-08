import { unstable_cache } from "next/cache";
import { getDashboardData } from "./dashboard-data";
import { canRetainSnapshot, primarySnapshotQuality, retainSnapshot } from "./dashboard-recovery";
import type { DashboardData } from "./types";
import { getEndpointConfig } from "./runtime-config";

// Next Data Cache survives request/process boundaries on supported hosting.
// Do not use a process-global object or a writable deployment filesystem.
export async function getResilientDashboardData(): Promise<DashboardData> {
  const season = new Date().getUTCFullYear();
  const endpoints = await getEndpointConfig();
  const providerScope = JSON.stringify([endpoints.openF1BaseUrl, endpoints.f1GraphqlEndpoint]);
  let attempted: DashboardData | null = null;
  const cached = unstable_cache(async (year: number, scope: string) => {
    // Scope participates in the cache key; credentials and URLs are never rendered.
    void scope;
    const data = await getDashboardData();
    attempted = data;
    if (!canRetainSnapshot(data, year) || primarySnapshotQuality(data) < 4) {
      throw new Error("Dashboard refresh did not produce a session-matched timing checkpoint");
    }
    return data;
  }, ["pphq-usable-race-checkpoint-v1"], { revalidate: 120 });
  try {
    const data = await cached(season, providerScope);
    if (!canRetainSnapshot(data, season)) return attempted ?? await getDashboardData();
    return attempted === data ? data : retainSnapshot(data, "server-cache", new Date().toISOString(), "Serving a server-cached checkpoint. Revalidation runs according to the server cache policy; the original capture time remains authoritative.");
  } catch (error) {
    // On a first visit with no server checkpoint, return the actual partial result.
    // Do not issue a second set of upstream requests or manufacture a demo race.
    if (attempted) return attempted;
    throw error;
  }
}
