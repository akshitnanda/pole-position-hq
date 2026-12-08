import type { DriverInsight } from "./types";
export function hasDriverStandings(driver: DriverInsight) {
  return driver.standingsAvailable !== false && !driver.id?.startsWith("fallback-");
}
export function driverStanding(driver: DriverInsight) {
  return hasDriverStandings(driver) ? `P${driver.standingPosition}` : "Unavailable";
}
export function driverMetric(driver: DriverInsight, key: "points" | "totalRaceWins" | "totalPodiums" | "totalPolePositions") {
  return hasDriverStandings(driver) ? driver[key] : "—";
}
