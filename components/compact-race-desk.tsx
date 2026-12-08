"use client";

import { useEffect, useRef } from "react";
import type { DashboardData } from "@/lib/types";
import { dossierColor, dossierLap } from "@/lib/driver-dossier";
import { evidenceTimestamp } from "@/lib/evidence-time";
import { formatBriefDate } from "@/lib/pit-wall-presentation";
import { FEED_STATUS_LABELS } from "@/lib/cockpit-status";
import styles from "./compact-race-desk.module.css";

type Layout = { path: string; name: string; sectors: { label: string; x: number; y: number }[] };

function gap(value: number | string | null, leader: boolean) {
  if (leader) return "Leader";
  if (typeof value === "number" && Number.isFinite(value)) return `${value >= 0 ? "+" : ""}${value.toFixed(3)}`;
  return typeof value === "string" && value.trim() ? value : "—";
}

export function CompactRaceDesk({ dashboard, selectedId, layout, onSelect, onExplore }: {
  dashboard: DashboardData; selectedId: string; layout: Layout | null;
  onSelect: (id: string) => void; onExplore: () => void;
}) {
  const timing = dashboard.timingTower;
  const selected = timing.session ? timing.entries.find(entry => entry.driverId === selectedId) : null;
  const driver = dashboard.standings.find(item => item.id === selectedId);
  const list = useRef<HTMLDivElement>(null);
  const control = dashboard.raceControl;
  useEffect(() => {
    const viewport = list.current;
    const row = viewport?.querySelector('[aria-pressed="true"]')?.closest("tr");
    if (!viewport || !row) return;
    const box = row.getBoundingClientRect();
    const bounds = viewport.getBoundingClientRect();
    // Keep focus context inside the timing scroller without moving the page.
    if (box.bottom > bounds.bottom) viewport.scrollTop += box.bottom - bounds.bottom;
    else if (box.top < bounds.top + 36) viewport.scrollTop -= bounds.top + 36 - box.top;
  }, [selectedId, timing.entries]);

  return <section id="race-timing" tabIndex={-1} className={styles.desk} aria-label="Compact race desk">
    <header className={styles.header}>
      <div><span className={styles.eyebrow}>Race desk / {FEED_STATUS_LABELS[timing.status]}</span>
        <h2>{timing.session ? `${timing.session.circuitName} · ${timing.session.sessionName}` : "Session timing unavailable"}</h2>
        <p>{timing.session ? <>Race date: <time dateTime={timing.session.dateStart}>{formatBriefDate(timing.session.dateStart)}</time> · </> : null}Snapshot: {evidenceTimestamp(timing.updatedAt)}</p>
      </div>
      <a href="#full-timing" onClick={() => {
        const sheet = document.getElementById("full-timing");
        if (sheet instanceof HTMLDetailsElement) sheet.open = true;
      }}>Full sheet & sectors ↓</a>
    </header>
    <div className={styles.monitor}>
      <section className={styles.timing} aria-label="Session timing">
        <div className={styles.panelTitle}><h3>Timing order</h3><span>{timing.session && timing.entries.length ? `${timing.entries.length} drivers · select to follow` : "Field unavailable"}</span></div>
        {timing.session && timing.entries.length ? <div ref={list} className={styles.scroller} tabIndex={0} role="region" aria-label="Scrollable race timing" data-testid="compact-timing-scroll" data-race-scroll>
          <table><caption className="sr-only">Session timing. Choose a driver to update sector and track context.</caption>
            <thead><tr><th scope="col">Pos</th><th scope="col">Driver</th><th scope="col">Gap</th><th scope="col">Last lap</th><th scope="col">Tyre</th></tr></thead>
            <tbody>{timing.entries.map(entry => <tr key={entry.driverId} data-selected={entry.driverId === selectedId}>
              <td>P{entry.position}</td>
              <td><button onClick={() => onSelect(entry.driverId)} aria-pressed={entry.driverId === selectedId} aria-label={`Follow ${entry.fullName}`}><i style={{ background: dossierColor(entry.teamColor) }} /><span>{entry.abbreviation}<small>{entry.fullName}</small></span></button></td>
              <td>{entry.raceStatus === "classified" ? gap(entry.gapToLeader, entry.position === 1) : entry.raceStatus.toUpperCase()}</td>
              <td>{dossierLap(entry.lastLap)}</td>
              <td>{entry.compound ?? "—"}<small>{entry.tyreAge == null ? "Age unavailable" : `${entry.tyreAge} laps`}</small></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className={styles.empty}><strong>No session-matched timing</strong><p>{timing.note}</p><p>Driver selection remains available in Driver studio.</p></div>}
        <details className={styles.receipt}><summary>Timing source & limitations</summary><p>{timing.note}</p><p>Gap values are in seconds unless the source supplies a lap or status label. Selecting a driver changes focus; it does not change this session snapshot.</p></details>
      </section>
      <div id="race-evidence" tabIndex={-1} className={styles.context}>
        <section className={styles.track} aria-label="Selected driver track context">
          <div className={styles.panelTitle}><h3>Following {selected?.abbreviation ?? driver?.abbreviation ?? "—"}</h3><button onClick={onExplore} disabled={!driver}>Explore selected driver ↗</button></div>
          <p className={styles.driverName}>{selected?.fullName ?? driver?.fullName ?? "No driver selected"}</p>
          {layout && timing.session ? <svg viewBox="0 35 560 290" role="img" aria-label={`${timing.session.circuitName} illustrative circuit outline`}>
            <path d={layout.path} fill="none" stroke="var(--line)" strokeWidth="18" strokeLinejoin="round" />
            <path d={layout.path} fill="none" stroke={dossierColor(selected?.teamColor ?? driver?.teamColor ?? "e10600")} strokeWidth="4" strokeLinejoin="round" />
            {layout.sectors.map(marker => <g key={marker.label}><rect x={marker.x - 17} y={marker.y - 12} width="34" height="24" rx="5" fill="var(--panel)" stroke="var(--line)"/><text x={marker.x} y={marker.y + 4} textAnchor="middle" fill="var(--foreground)" fontSize="13">{marker.label}</text></g>)}
          </svg> : <svg viewBox="0 0 340 150" role="img" aria-label="Three-sector schematic, not a circuit outline">
            <path d="M116 112 A55 55 0 0 1 125 29" fill="none" stroke="var(--muted)" strokeWidth="5" />
            <path d="M131 25 A55 55 0 0 1 219 64" fill="none" stroke="var(--muted)" strokeWidth="5" />
            <path d="M219 72 A55 55 0 0 1 121 117" fill="none" stroke="var(--muted)" strokeWidth="5" />
            <text x="170" y="72" textAnchor="middle" fill="var(--foreground)" fontSize="11">SECTOR GUIDE</text>
            <text x="170" y="88" textAnchor="middle" fill="var(--muted)" fontSize="9">Not a circuit shape</text>
            <text x="91" y="65" fill="var(--foreground)" fontSize="12">S1</text><text x="217" y="30" fill="var(--foreground)" fontSize="12">S2</text><text x="196" y="135" fill="var(--foreground)" fontSize="12">S3</text>
          </svg>}
          <div className={styles.sectors}>{(["sector1", "sector2", "sector3"] as const).map((key, index) => <div key={key}><span>S{index + 1}</span><strong>{selected?.sectors[key] != null && Number.isFinite(selected.sectors[key]) && selected.sectors[key]! > 0 ? `${selected.sectors[key]!.toFixed(3)}s` : "—"}</strong></div>)}</div>
          <p className={styles.note}>{selected ? "Sector times from this timing snapshot." : "No timing row for the selected driver in this session."} {layout ? "Illustrated layout" : "No matching circuit outline; schematic only"}; no GPS positions or live car movement.</p>
        </section>
        <section className={styles.control} aria-label="Race control channel">
          <div className={styles.panelTitle}><h3>Race control</h3><span data-flag={control.flag}>{control.flag === "Idle" ? "Standby" : control.flag}</span></div>
          <p className={styles.note}>Independent channel · no session attribution supplied. Not synchronized to the timing archive.</p>
          <p className={styles.message}>{control.message || "No verified race-control update available."}</p>
          {control.events.length ? <ol className={styles.events} tabIndex={0} aria-label="Scrollable race control messages" data-race-scroll>{control.events.map(event => <li key={event.id}><time dateTime={event.timestamp}>{evidenceTimestamp(event.timestamp)}</time><p>{event.message}</p>{event.driverId === selectedId && <span>Selected driver</span>}</li>)}</ol> : <p className={styles.note}>No verified messages in this snapshot. Timing and driver exploration remain available.</p>}
        </section>
      </div>
    </div>
  </section>;
}
