import type { DashboardData } from "./types";

// Never borrow another driver's timing or join strategy from a different session.
export function getDriverRaceSnapshot(dashboard: DashboardData, driverId: string) {
  const timing = dashboard.timingTower;
  const entry = timing.session ? timing.entries.find((item) => item.driverId === driverId) ?? null : null;
  const sameSession = Boolean(timing.session && dashboard.strategy.session &&
    timing.session.sessionKey === dashboard.strategy.session.sessionKey);
  return {
    session: timing.session,
    entry,
    status: timing.status,
    updatedAt: timing.updatedAt,
    note: timing.note,
    strategy: sameSession ? dashboard.strategy.drivers.find((item) => item.driverId === driverId) ?? null : null,
    strategyStatus: sameSession ? dashboard.strategy.status : null,
  };
}

export function dossierLap(seconds: number | null | undefined) {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const milliseconds = Math.round(seconds * 1000);
  return `${Math.floor(milliseconds / 60000)}:${((milliseconds % 60000) / 1000).toFixed(3).padStart(6, "0")}`;
}

export function dossierColor(value: string) {
  const hex = value.replace(/^#/, "");
  return /^[a-f\d]{6}$/i.test(hex) ? `#${hex}` : "#e10600";
}

export function dossierPortrait(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "media.formula1.com") return null;
    // Preserve identity and asset path; only upgrade the supplied CDN rendition.
    url.pathname = url.pathname.replace(/\.transform\/1col\/image\.png$/, ".transform/5col/image.png");
    return url.href;
  } catch { return null; }
}

export function createDriverDossier(dashboard: DashboardData, driverId: string) {
  const driver = dashboard.standings.find(item => item.id === driverId);
  if (!driver) return null;
  const opponents = dashboard.standings.filter(item => item.id !== driverId)
    .map(item => ({ driver: item, race: getDriverRaceSnapshot(dashboard, item.id) }));
  // The complete matchup stays fixed even if the dashboard receives new data.
  return structuredClone({ driver, race: getDriverRaceSnapshot(dashboard, driverId), opponents,
    season: dashboard.season, generatedAt: dashboard.generatedAt });
}

export type DriverDossier = NonNullable<ReturnType<typeof createDriverDossier>>;

export function preferredOpponent(dossier: DriverDossier) {
  const knownTeam = dossier.driver.teamName.trim() && !/unavailable|unknown/i.test(dossier.driver.teamName);
  return (knownTeam ? dossier.opponents.find(item => item.driver.teamName === dossier.driver.teamName) : null)
    ?? dossier.opponents[0] ?? null;
}

export function bestLapDeltaMs(left: ReturnType<typeof getDriverRaceSnapshot>, right: ReturnType<typeof getDriverRaceSnapshot>) {
  if (!left.session || !right.session || left.session.sessionKey !== right.session.sessionKey ||
    !["live", "cached"].includes(left.status) || !["live", "cached"].includes(right.status) ||
    !left.entry || !right.entry || left.entry.driverId === right.entry.driverId) return null;
  const a = left.entry.bestLap, b = right.entry.bestLap;
  if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
  return Math.round(a * 1000) - Math.round(b * 1000);
}
