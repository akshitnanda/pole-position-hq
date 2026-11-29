"use client";

import { useState } from "react";
import { bestLapDeltaMs, dossierLap, preferredOpponent, type DriverDossier } from "@/lib/driver-dossier";
import { formatBriefDate } from "@/lib/pit-wall-presentation";
import styles from "./driver-showcase.module.css";
import { driverStanding, driverMetric } from "@/lib/driver-metrics";

export function DriverComparison({ dossier }: { dossier: DriverDossier }) {
  const [opponentId, setOpponentId] = useState(() => preferredOpponent(dossier)?.driver.id ?? "");
  const opponent = dossier.opponents.find(item => item.driver.id === opponentId);
  if (!opponent) return <p className={styles.empty}>No other driver is available in this snapshot to compare.</p>;
  const { driver, race } = dossier;
  const delta = bestLapDeltaMs(race, opponent.race);
  const rows = [
    ["Championship", driverStanding(driver), driverStanding(opponent.driver)],
    ["Season points", driverMetric(driver, "points"), driverMetric(opponent.driver, "points")],
    ["Career wins", driverMetric(driver, "totalRaceWins"), driverMetric(opponent.driver, "totalRaceWins")],
    ["Career podiums", driverMetric(driver, "totalPodiums"), driverMetric(opponent.driver, "totalPodiums")],
    ["Career poles", driverMetric(driver, "totalPolePositions"), driverMetric(opponent.driver, "totalPolePositions")],
  ];
  return <div className={styles.comparison}>
    <label className={styles.compareSelect}>Compare with
      <select value={opponentId} onChange={event => setOpponentId(event.target.value)} aria-label="Comparison driver">
        {dossier.opponents.map(item => <option key={item.driver.id} value={item.driver.id}>{item.driver.fullName} · {item.driver.teamName}</option>)}
      </select>
    </label>
    <table className={styles.compareTable}>
      <caption>{dossier.season} standings &amp; recorded career totals</caption>
      <thead><tr><th scope="col">Metric</th><th scope="col">{driver.fullName}</th><th scope="col">{opponent.driver.fullName}</th></tr></thead>
      <tbody>{rows.map(([label, a, b]) => <tr key={label}><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>)}</tbody>
    </table>
    <div className={styles.lapComparison}>
      <span className={styles.eyebrow}>Session best laps</span>
      <div><span>{driver.abbreviation}<strong>{dossierLap(race.entry?.bestLap)}</strong></span><span>{opponent.driver.abbreviation}<strong>{dossierLap(opponent.race.entry?.bestLap)}</strong></span></div>
      <div>{[{ driver, race }, opponent].map(item => <span key={item.driver.id}>{item.driver.abbreviation}: {item.race.status}<br/>Session {item.race.session?.sessionKey ?? "unavailable"}<br/>Snapshot {item.race.updatedAt ? formatBriefDate(item.race.updatedAt) : "time unavailable"}</span>)}</div>
      <p role="status">{delta == null ? "No comparable recorded laps. Both drivers need valid laps from the same live or cached session."
        : delta === 0 ? "Equal recorded best laps to the millisecond."
          : `${driver.abbreviation} ${delta > 0 ? "+" : "−"}${(Math.abs(delta) / 1000).toFixed(3)}s vs ${opponent.driver.abbreviation} (${delta > 0 ? "slower" : "faster"}).`}</p>
      <small>Recorded lap comparison only. Fuel loads, tyres and track conditions may differ; this is not an overall driver rating.</small>
    </div>
    <p className={styles.context}>Season/career snapshot: {formatBriefDate(dossier.generatedAt)}. Opponent changes use this same frozen snapshot.</p>
  </div>;
}
